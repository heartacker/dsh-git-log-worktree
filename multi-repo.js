/**
 * Multi-repository workspace discovery and active-repo tracking (pure Node.js,
 * zero DSH imports).
 *
 * When a Session's working directory is a parent folder containing multiple
 * independent Git repositories (and is not itself inside a Git repository),
 * this module:
 *   1. Shallowly discovers sub-repositories up to `maxDepth` (default 2),
 *      reading `.git/HEAD` and git metadata `mtimeMs` directly from disk
 *      without spawning `git` subprocesses.
 *   2. Tracks which sub-repository the Session most recently touched via tool
 *      call / result events (auto-follow ON by default).
 *   3. Lets the user pin any sub-repository manually or switch back to
 *      auto-follow mode, without changing the Agent's real working directory.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { normalizePath } from './relax.js'

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'out',
  'target',
  'vendor',
  '__pycache__',
  '.venv',
  'venv',
  'coverage',
  '.next',
  '.nuxt',
  '.cache',
  '.turbo',
])

const DEFAULT_MAX_DEPTH = 2
const DEFAULT_MAX_REPOS = 64
const DEFAULT_SCAN_TTL_MS = 5000

/**
 * Whether `dir` itself is inside a Git repository (walking up to filesystem
 * root). Checks for both `.git` directories and `.git` worktree files.
 */
export function isInsideGitRepo(dir) {
  if (typeof dir !== 'string' || dir.trim() === '') return false
  let current = resolve(dir)
  while (true) {
    if (existsSync(join(current, '.git'))) return true
    const parent = dirname(current)
    if (parent === current) return false
    current = parent
  }
}

/**
 * Resolve the actual git metadata directory for a repo root (handles both
 * normal `.git/` directories and linked worktree `.git` pointer files).
 */
function resolveGitDir(repoRoot) {
  const dotGit = join(repoRoot, '.git')
  try {
    const st = statSync(dotGit)
    if (st.isDirectory()) return dotGit
    if (st.isFile()) {
      const content = readFileSync(dotGit, 'utf8')
      const match = /^gitdir:\s*(.+)$/m.exec(content)
      if (match) return resolve(repoRoot, match[1].trim())
    }
  } catch {
    // ignore unreadable .git
  }
  return null
}

/**
 * Read the current branch name (or abbreviated detached commit) directly from
 * `.git/HEAD` without spawning a subprocess.
 */
function readBranchFromGitDir(gitDir) {
  if (gitDir === null) return null
  try {
    const head = readFileSync(join(gitDir, 'HEAD'), 'utf8').trim()
    if (head.startsWith('ref:')) {
      const ref = head.slice(4).trim()
      return ref.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : ref
    }
    if (/^[0-9a-f]{7,64}$/i.test(head)) return '@' + head.slice(0, 7)
  } catch {
    // ignore
  }
  return null
}

/**
 * Estimate recent activity timestamp of a repo from its git metadata files
 * (`.git/index`, `.git/HEAD`, `.git/logs/HEAD`, `.git/FETCH_HEAD`).
 */
function readGitActivityMtime(repoRoot, gitDir) {
  let latest = 0
  if (gitDir !== null) {
    for (const rel of ['index', 'HEAD', join('logs', 'HEAD'), 'FETCH_HEAD']) {
      try {
        const m = statSync(join(gitDir, rel)).mtimeMs
        if (m > latest) latest = m
      } catch {
        // file may not exist (e.g. fresh repo without index or logs)
      }
    }
  }
  if (latest === 0) {
    try {
      latest = statSync(repoRoot).mtimeMs
    } catch {
      latest = 0
    }
  }
  return latest
}

/**
 * Shallowly discover Git repositories under `rootDir` up to `maxDepth` levels.
 * Stops descending into a directory once `.git` is found there.
 */
export function discoverSubRepos(rootDir, options = {}) {
  if (typeof rootDir !== 'string' || rootDir.trim() === '') return []
  const maxDepth = Number.isInteger(options.maxDepth) && options.maxDepth >= 1 ? options.maxDepth : DEFAULT_MAX_DEPTH
  const maxRepos = Number.isInteger(options.maxRepos) && options.maxRepos >= 1 ? options.maxRepos : DEFAULT_MAX_REPOS
  const absRoot = resolve(rootDir)
  const repos = []

  const walk = (dir, relPrefix, depth) => {
    if (depth > maxDepth || repos.length >= maxRepos) return
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (repos.length >= maxRepos) break
      if (!entry.isDirectory()) continue
      const name = entry.name
      if (name.startsWith('.') || IGNORED_DIRS.has(name)) continue
      const fullPath = join(dir, name)
      const relName = relPrefix === '' ? name : `${relPrefix}/${name}`
      if (existsSync(join(fullPath, '.git'))) {
        const gitDir = resolveGitDir(fullPath)
        repos.push({
          path: fullPath,
          name: relName,
          branch: readBranchFromGitDir(gitDir),
          mtimeMs: readGitActivityMtime(fullPath, gitDir),
        })
      } else if (depth < maxDepth) {
        walk(fullPath, relName, depth + 1)
      }
    }
  }

  walk(absRoot, '', 1)
  repos.sort((a, b) => b.mtimeMs - a.mtimeMs || a.name.localeCompare(b.name))
  return repos
}

/**
 * Collect string values from a session event (bounded in depth and count so
 * large tool outputs stay fast).
 */
function collectStrings(value, out, state) {
  if (value === null || value === undefined || state.count >= 120) return
  if (typeof value === 'string') {
    if (value.length > 0) {
      out.push(value.length > 4096 ? value.slice(0, 4096) : value)
      state.count++
    }
    return
  }
  if (typeof value !== 'object' || state.depth >= 5) return
  state.depth++
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length && state.count < 120; i++) {
      collectStrings(value[i], out, state)
    }
  } else {
    for (const val of Object.values(value)) {
      if (state.count >= 120) break
      collectStrings(val, out, state)
    }
  }
  state.depth--
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Extract the sub-repository path referenced by a Session event (e.g. tool
 * call file path or shell command mentioning a sub-repo folder).
 * Prefers the longest matching repo path/name.
 */
export function extractRepoFromEvent(event, repos, options = {}) {
  if (!event || !Array.isArray(repos) || repos.length === 0) return null
  const caseInsensitive = options.caseInsensitive
  const strings = []
  collectStrings(event.data ?? event, strings, { depth: 0, count: 0 })
  if (strings.length === 0) return null

  const normalizedRepos = repos.map(repo => ({
    repo,
    normPath: normalizePath(repo.path, caseInsensitive),
    normName: normalizePath(repo.name, caseInsensitive),
  }))
  // Longest first so nested matches (e.g. apps/web) win over shorter prefixes.
  normalizedRepos.sort((a, b) => b.normPath.length - a.normPath.length)

  // Pass 1: direct normalized absolute path match.
  for (const raw of strings) {
    const norm = normalizePath(raw, caseInsensitive)
    for (const item of normalizedRepos) {
      if (norm === item.normPath || norm.startsWith(item.normPath + '/') || norm.includes(item.normPath + '/')) {
        return item.repo.path
      }
    }
  }

  // Pass 2: relative path / command argument match on repo.name with token boundaries.
  const flags = caseInsensitive === false ? '' : 'i'
  for (const raw of strings) {
    const unixRaw = raw.replaceAll('\\', '/')
    for (const item of normalizedRepos) {
      const pattern = new RegExp(`(?:^|[\\s"'=:(])${escapeRegex(item.repo.name)}(?:$|[\\s"'/:),;])`, flags)
      if (pattern.test(unixRaw)) return item.repo.path
    }
  }

  return null
}

/**
 * Per-session multi-repo tracker with auto-follow (enabled by default) and
 * manual repo pinning.
 */
export class MultiRepoTracker {
  #sessions = new Map()
  #maxDepth
  #scanTtlMs

  constructor(options = {}) {
    this.#maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH
    this.#scanTtlMs = options.scanTtlMs ?? DEFAULT_SCAN_TTL_MS
  }

  #ensureSession(sessionId, realCwd, forceScan = false) {
    const rootKey = normalizePath(realCwd)
    let entry = this.#sessions.get(sessionId)
    if (entry === undefined || entry.rootKey !== rootKey) {
      entry = {
        rootDir: realCwd,
        rootKey,
        autoFollow: true,
        pinnedRepo: null,
        recentRepo: null,
        touchedAt: new Map(),
        repos: [],
        scannedAt: 0,
      }
      this.#sessions.set(sessionId, entry)
    }
    const now = Date.now()
    if (forceScan || entry.scannedAt === 0 || now - entry.scannedAt > this.#scanTtlMs) {
      entry.repos = discoverSubRepos(realCwd, { maxDepth: this.#maxDepth })
      entry.scannedAt = now
    }
    return entry
  }

  #pickActive(entry) {
    if (entry.repos.length === 0) return null
    const findByPath = (p) => {
      if (p === null) return null
      const key = normalizePath(p)
      return entry.repos.find(r => normalizePath(r.path) === key)?.path ?? null
    }
    if (!entry.autoFollow) {
      const pinned = findByPath(entry.pinnedRepo)
      if (pinned !== null) return pinned
    }
    const recent = findByPath(entry.recentRepo)
    if (recent !== null) return recent
    return entry.repos[0].path
  }

  /**
   * Resolve the effective directory for ForgePanelController.
   * Returns `realCwd` untouched when `realCwd` is already inside a Git repo
   * or has no discovered sub-repos.
   */
  resolveDirectory(sessionId, realCwd) {
    if (typeof realCwd !== 'string' || realCwd.trim() === '' || isInsideGitRepo(realCwd)) {
      return realCwd
    }
    const entry = this.#ensureSession(sessionId, realCwd, false)
    return this.#pickActive(entry) ?? realCwd
  }

  /**
   * Observe a committed Session event and update the most recently touched
   * sub-repository if `realCwd` is a multi-repo parent folder.
   */
  observeEvent(sessionId, realCwd, event) {
    if (typeof realCwd !== 'string' || realCwd.trim() === '' || isInsideGitRepo(realCwd)) {
      return { changed: false, activeRepo: null }
    }
    const type = event?.type
    if (type !== 'tool/call' && type !== 'tool/result') {
      return { changed: false, activeRepo: null }
    }
    const entry = this.#ensureSession(sessionId, realCwd, false)
    if (entry.repos.length === 0) return { changed: false, activeRepo: null }
    const before = this.#pickActive(entry)
    const matched = extractRepoFromEvent(event, entry.repos)
    if (matched === null) return { changed: false, activeRepo: before }
    entry.recentRepo = matched
    entry.touchedAt.set(normalizePath(matched), Date.now())
    const after = this.#pickActive(entry)
    const changed = after !== null && (before === null || normalizePath(before) !== normalizePath(after))
    return { changed, activeRepo: after }
  }

  /**
   * Return the current multi-repo UI state for a Session.
   */
  getState(sessionId, realCwd, options = {}) {
    if (typeof realCwd !== 'string' || realCwd.trim() === '' || isInsideGitRepo(realCwd)) {
      return {
        multiRepo: false,
        rootDir: realCwd ?? '',
        activeRepo: null,
        autoFollow: true,
        repos: [],
      }
    }
    const entry = this.#ensureSession(sessionId, realCwd, options.forceScan === true)
    const activeRepo = this.#pickActive(entry)
    const activeKey = activeRepo === null ? '' : normalizePath(activeRepo)
    const repos = entry.repos
      .map(repo => {
        const key = normalizePath(repo.path)
        const touchedAt = entry.touchedAt.get(key) ?? 0
        return {
          path: repo.path,
          name: repo.name,
          branch: repo.branch,
          mtimeMs: Math.max(repo.mtimeMs, touchedAt),
          touchedAt,
          active: key === activeKey,
        }
      })
      .sort((a, b) => b.touchedAt - a.touchedAt || b.mtimeMs - a.mtimeMs || a.name.localeCompare(b.name))
    return {
      multiRepo: repos.length > 0,
      rootDir: realCwd,
      activeRepo,
      autoFollow: entry.autoFollow,
      repos,
    }
  }

  /**
   * Manually pin a sub-repository (disables auto-follow until re-enabled).
   */
  selectRepo(sessionId, realCwd, repoPath) {
    if (typeof realCwd !== 'string' || isInsideGitRepo(realCwd)) {
      return this.getState(sessionId, realCwd)
    }
    const entry = this.#ensureSession(sessionId, realCwd, false)
    const targetKey = normalizePath(repoPath)
    const found = entry.repos.find(r => normalizePath(r.path) === targetKey)
    if (found !== undefined) {
      entry.pinnedRepo = found.path
      entry.autoFollow = false
      entry.touchedAt.set(targetKey, Date.now())
    }
    return this.getState(sessionId, realCwd)
  }

  /**
   * Toggle auto-follow mode for a Session.
   */
  setAutoFollow(sessionId, realCwd, enabled) {
    if (typeof realCwd !== 'string' || isInsideGitRepo(realCwd)) {
      return this.getState(sessionId, realCwd)
    }
    const entry = this.#ensureSession(sessionId, realCwd, false)
    entry.autoFollow = enabled === true
    if (entry.autoFollow) entry.pinnedRepo = null
    return this.getState(sessionId, realCwd)
  }

  deleteSession(sessionId) {
    this.#sessions.delete(sessionId)
  }
}
