// Unit tests for multi-repo.js (sub-repo discovery, event attribution,
// auto-follow, and manual pinning).
// Run: node scripts/test-multi-repo.mjs
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  MultiRepoTracker,
  discoverSubRepos,
  extractRepoFromEvent,
  isInsideGitRepo,
} from '../multi-repo.js'

let passed = 0
let failed = 0

function test(name, fn) {
  try {
    fn()
    passed++
    console.log('PASS ' + name)
  } catch (err) {
    failed++
    console.log('FAIL ' + name + ': ' + (err?.message ?? err))
  }
}

function makeFakeRepo(dir, branchOrSha, mtimeSec) {
  const gitDir = join(dir, '.git')
  mkdirSync(gitDir, { recursive: true })
  const head = branchOrSha.startsWith('ref:') ? branchOrSha : `ref: refs/heads/${branchOrSha}`
  writeFileSync(join(gitDir, 'HEAD'), head + '\n', 'utf8')
  const indexPath = join(gitDir, 'index')
  writeFileSync(indexPath, 'fake-index', 'utf8')
  if (typeof mtimeSec === 'number') {
    const t = new Date(mtimeSec * 1000)
    utimesSync(indexPath, t, t)
    utimesSync(join(gitDir, 'HEAD'), t, t)
  }
}

test('isInsideGitRepo detects repo roots, subdirectories, worktree .git files, and non-repo parents', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'dgw-isgit-'))
  try {
    const repo = join(tmp, 'repo-a')
    const sub = join(repo, 'src', 'deep')
    mkdirSync(sub, { recursive: true })
    makeFakeRepo(repo, 'main')

    const wt = join(tmp, 'wt-a')
    mkdirSync(wt, { recursive: true })
    writeFileSync(join(wt, '.git'), 'gitdir: ../repo-a/.git\n', 'utf8')

    assert.equal(isInsideGitRepo(tmp), false)
    assert.equal(isInsideGitRepo(repo), true)
    assert.equal(isInsideGitRepo(sub), true)
    assert.equal(isInsideGitRepo(wt), true)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('discoverSubRepos scans up to depth 2, ignores node_modules/hidden, reads branches, and sorts by mtime', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'dgw-discover-'))
  try {
    makeFakeRepo(join(tmp, 'repo-old'), 'main', 1700000100)
    makeFakeRepo(join(tmp, 'repo-new'), 'feat/ui', 1700000500)
    makeFakeRepo(join(tmp, 'group', 'nested-repo'), 'dev', 1700000300)
    // Depth 3 should be ignored when maxDepth=2
    makeFakeRepo(join(tmp, 'a', 'b', 'too-deep'), 'main', 1700000900)
    // Ignored directories
    makeFakeRepo(join(tmp, 'node_modules', 'dep-repo'), 'main', 1700000900)
    makeFakeRepo(join(tmp, '.hidden', 'secret-repo'), 'main', 1700000900)

    const repos = discoverSubRepos(tmp, { maxDepth: 2 })
    assert.deepEqual(repos.map(r => r.name), ['repo-new', 'group/nested-repo', 'repo-old'])
    assert.deepEqual(repos.map(r => r.branch), ['feat/ui', 'dev', 'main'])
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('extractRepoFromEvent matches absolute paths, relative paths, and git -C commands', () => {
  const repos = [
    { path: 'C:/ws/repo-a', name: 'repo-a' },
    { path: 'C:/ws/apps/web', name: 'apps/web' },
  ]
  assert.equal(
    extractRepoFromEvent({ type: 'tool/call', data: { path: 'C:\\ws\\repo-a\\src\\index.js' } }, repos, { caseInsensitive: true }),
    'C:/ws/repo-a',
  )
  assert.equal(
    extractRepoFromEvent({ type: 'tool/call', data: { cmd: 'git -C apps/web status' } }, repos, { caseInsensitive: true }),
    'C:/ws/apps/web',
  )
  assert.equal(
    extractRepoFromEvent({ type: 'tool/call', data: { path: 'C:/other/unrelated.txt' } }, repos, { caseInsensitive: true }),
    null,
  )
})

test('MultiRepoTracker defaults to auto-follow, switches on tool events, and respects manual pinning', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'dgw-tracker-'))
  try {
    const repoOld = join(tmp, 'repo-old')
    const repoNew = join(tmp, 'repo-new')
    makeFakeRepo(repoOld, 'main', 1700000100)
    makeFakeRepo(repoNew, 'feat/x', 1700000500)

    const tracker = new MultiRepoTracker({ maxDepth: 2 })
    // Cold start picks the most recently active repo (repo-new).
    assert.equal(tracker.resolveDirectory('s1', tmp), repoNew)

    // Tool call touching repo-old switches automatically (autoFollow is true by default).
    const res1 = tracker.observeEvent('s1', tmp, { type: 'tool/call', data: { path: join(repoOld, 'index.js') } })
    assert.equal(res1.changed, true)
    assert.equal(res1.activeRepo, repoOld)
    assert.equal(tracker.resolveDirectory('s1', tmp), repoOld)

    // Manual select pins repo-new and disables auto-follow.
    const pinned = tracker.selectRepo('s1', tmp, repoNew)
    assert.equal(pinned.autoFollow, false)
    assert.equal(pinned.activeRepo, repoNew)

    // Tool call touching repo-old does NOT override pinned repo-new.
    const res2 = tracker.observeEvent('s1', tmp, { type: 'tool/call', data: { path: join(repoOld, 'README.md') } })
    assert.equal(res2.changed, false)
    assert.equal(tracker.resolveDirectory('s1', tmp), repoNew)

    // Re-enabling auto-follow returns to the most recently touched repo (repo-old).
    const resumed = tracker.setAutoFollow('s1', tmp, true)
    assert.equal(resumed.autoFollow, true)
    assert.equal(resumed.activeRepo, repoOld)

    // Single-repo cwd is passed through untouched.
    assert.equal(tracker.resolveDirectory('s2', repoOld), repoOld)
    assert.equal(tracker.getState('s2', repoOld).multiRepo, false)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

if (failed !== 0) {
  console.log(`FAILURES: ${failed} (${passed} passed)`)
  process.exitCode = 1
} else {
  console.log(`ALL PASS (${passed} tests)`)
}
