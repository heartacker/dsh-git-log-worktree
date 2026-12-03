// Unit tests for relax.js (relaxedProjectionOf / withinPath behavior).
// Run: node scripts/test-relax.mjs
import assert from 'node:assert/strict'
import { relaxedProjectionOf } from '../relax.js'

const fakeZod = {
  any: () => ({ type: 'any' }),
  array: (item) => ({ type: 'array', item, default: (val) => ({ type: 'array', item, default: val }) }),
}

function makeDefinition(shippedApply) {
  return {
    key: 'forgeWorktree',
    stateVersion: 1,
    stateSchema: {
      extend: (shape) => ({ extended: shape }),
    },
    init: (header) => ({
      request: header?.request ?? null,
      stepped: false,
      cwd: header?.cwd ?? null,
      created: null,
    }),
    apply: shippedApply,
  }
}

const hooks = {
  recordOf: (event) => event.record,
  isCreatedRecord: (record) => record.type === 'plugin:worktree/created',
  parseCreated: (data) => (data && typeof data.path === 'string'
    ? { ok: true, value: data }
    : { ok: false }),
}

function shippedFold(state, event) {
  if (event.type === 'step') return { ...state, stepped: true }
  if (event.type === 'cwd') return { ...state, cwd: event.cwd }
  if (event.type === 'release') return { ...state, created: null }
  if (event.record?.type === 'plugin:worktree/created') {
    // Shipped fold only applies creation before the first step when a request is open.
    if (state.request !== null && !state.stepped && state.created === null) {
      return { ...state, created: { ...event.record.data, from: state.request.from } }
    }
    return state
  }
  return state
}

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

test('metadata: bumps stateVersion by 2 and initializes history', () => {
  const proj = relaxedProjectionOf(makeDefinition(shippedFold), hooks, fakeZod)
  assert.equal(proj.stateVersion, 3)
  assert.ok(proj.stateSchema.extended.history)
  const initState = proj.init({ cwd: 'C:/repo' })
  assert.deepEqual(initState.history, [])
  assert.equal(initState.cwd, 'C:/repo')
})

test('mid-conversation worktree binding after stepped', () => {
  const proj = relaxedProjectionOf(makeDefinition(shippedFold), hooks, fakeZod)
  let state = proj.init({ cwd: 'C:/repo' })
  state = proj.apply(state, { type: 'step' })
  assert.equal(state.stepped, true)

  const wt = { path: 'C:/repo/.wt/feat-a', branch: 'feat-a' }
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: wt } })

  assert.deepEqual(state.created, { ...wt, from: null })
  assert.equal(state.history.length, 1)
  assert.deepEqual(state.history[0], { ...wt, from: null })

  // Duplicate path is not added twice to history.
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: wt } })
  assert.equal(state.history.length, 1)

  // Malformed record keeps shipped result.
  const beforeMalformed = state
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: { bad: true } } })
  assert.equal(state.history.length, 1)
  assert.deepEqual(state.created, beforeMalformed.created)
})

test('official pre-first-message flow preserves request.from', () => {
  const proj = relaxedProjectionOf(makeDefinition(shippedFold), hooks, fakeZod)
  let state = proj.init({ request: { from: 'main' }, cwd: 'C:/repo' })
  const wt = { path: 'C:/repo/.wt/official', branch: 'feat-official' }

  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: wt } })
  assert.deepEqual(state.created, { ...wt, from: 'main' })
  assert.deepEqual(state.history, [{ ...wt, from: 'main' }])
})

test('directory-following with mixed Windows and POSIX separators and trailing slashes', () => {
  const proj = relaxedProjectionOf(makeDefinition(shippedFold), hooks, fakeZod)
  let state = proj.init({ cwd: 'C:\\Repo' })
  state = proj.apply(state, { type: 'step' })

  const wt1 = { path: 'C:\\Repo\\.wt\\wt1\\', branch: 'b1' }
  const wt2 = { path: 'C:/Repo/.wt/wt2/', branch: 'b2' }
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: wt1 } })
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: wt2 } })
  assert.equal(state.created.branch, 'b2')

  // Enter wt1 subdirectory with mixed separators, different case, and trailing slash.
  state = proj.apply(state, { type: 'cwd', cwd: 'c:/repo\\.wt/WT1/src/utils///' })
  assert.equal(state.created.branch, 'b1')

  // Exact match on wt1 with opposite separator and no trailing slash.
  state = proj.apply(state, { type: 'cwd', cwd: 'C:/Repo/.wt/wt1' })
  assert.equal(state.created.branch, 'b1')

  // Prefix-collision path (wt10) must NOT match wt1; falls back to newest (wt2).
  state = proj.apply(state, { type: 'cwd', cwd: 'C:\\Repo\\.wt\\wt10\\src' })
  assert.equal(state.created.branch, 'b2')

  // Null cwd falls back to newest (wt2).
  state = proj.apply(state, { type: 'cwd', cwd: null })
  assert.equal(state.created.branch, 'b2')
})

test('preserves history updates even when shipped(state, event) returns state unchanged', () => {
  // Always returns the exact same state reference.
  const noopShipped = (state) => state
  const proj = relaxedProjectionOf(makeDefinition(noopShipped), hooks, fakeZod)
  const initial = proj.init({ cwd: '/work/repo' })
  const wt = { path: '/work/repo/.wt/x', branch: 'x' }

  const next = proj.apply(initial, { record: { type: 'plugin:worktree/created', data: wt } })
  assert.notEqual(next, initial)
  assert.equal(next.history.length, 1)
  assert.deepEqual(next.history[0], { ...wt, from: null })
  assert.deepEqual(next.created, { ...wt, from: null })
})

test('worktree release and switching between worktrees', () => {
  const proj = relaxedProjectionOf(makeDefinition(shippedFold), hooks, fakeZod)
  let state = proj.init({ cwd: '/repo' })
  state = proj.apply(state, { type: 'step' })

  // Release with empty history keeps created null.
  state = proj.apply(state, { type: 'release' })
  assert.equal(state.created, null)

  const wt1 = { path: '/repo/.wt/one', branch: 'one' }
  const wt2 = { path: '/repo/.wt/two', branch: 'two' }
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: wt1 } })
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: wt2 } })
  assert.equal(state.created.branch, 'two')

  // Switch to wt1 via cwd.
  state = proj.apply(state, { type: 'cwd', cwd: '/repo/.wt/one/pkg' })
  assert.equal(state.created.branch, 'one')

  // If shipped clears created while stepped and cwd is inside wt1, directory-following re-binds wt1.
  state = proj.apply(state, { type: 'release' })
  assert.equal(state.created.branch, 'one')

  // Switch back to wt2.
  state = proj.apply(state, { type: 'cwd', cwd: '/repo/.wt/two' })
  assert.equal(state.created.branch, 'two')
})

test('deduplicates history across mixed separators and case on case-insensitive platforms', () => {
  const proj = relaxedProjectionOf(makeDefinition(shippedFold), hooks, fakeZod, { caseInsensitive: true })
  let state = proj.init({ cwd: 'C:/Repo' })
  state = proj.apply(state, { type: 'step' })

  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: { path: 'C:\\Repo\\.wt\\feat\\', branch: 'feat' } } })
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: { path: 'c:/repo/.wt/FEAT', branch: 'feat' } } })
  assert.equal(state.history.length, 1)
})

test('picks the most specific (longest-prefix) nested worktree regardless of creation order', () => {
  const proj = relaxedProjectionOf(makeDefinition(shippedFold), hooks, fakeZod, { caseInsensitive: true })
  let state = proj.init({ cwd: '/repo' })
  state = proj.apply(state, { type: 'step' })

  // Nested worktree created BEFORE outer worktree.
  const nested = { path: '/repo/.wt/outer/nested', branch: 'nested' }
  const outer = { path: '/repo/.wt/outer', branch: 'outer' }
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: nested } })
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: outer } })

  state = proj.apply(state, { type: 'cwd', cwd: '/repo/.wt/outer/nested/src' })
  assert.equal(state.created.branch, 'nested')

  state = proj.apply(state, { type: 'cwd', cwd: '/repo/.wt/outer/other' })
  assert.equal(state.created.branch, 'outer')
})

test('respects case-sensitive matching when caseInsensitive is false', () => {
  const proj = relaxedProjectionOf(makeDefinition(shippedFold), hooks, fakeZod, { caseInsensitive: false })
  let state = proj.init({ cwd: '/Repo' })
  state = proj.apply(state, { type: 'step' })

  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: { path: '/Repo/.wt/Alpha', branch: 'alpha' } } })
  state = proj.apply(state, { record: { type: 'plugin:worktree/created', data: { path: '/Repo/.wt/alpha', branch: 'alpha-lower' } } })
  assert.equal(state.history.length, 2)

  state = proj.apply(state, { type: 'cwd', cwd: '/Repo/.wt/Alpha/src' })
  assert.equal(state.created.branch, 'alpha')
  state = proj.apply(state, { type: 'cwd', cwd: '/Repo/.wt/alpha/src' })
  assert.equal(state.created.branch, 'alpha-lower')
})

if (failed !== 0) {
  console.log(`FAILURES: ${failed} (${passed} passed)`)
  process.exitCode = 1
} else {
  console.log(`ALL PASS (${passed} tests)`)
}
