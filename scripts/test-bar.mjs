// Reference-stability, rendering, and interaction tests for the branch-chip component.
// Run: node scripts/test-bar.mjs
//
// The selector contract is the load-bearing part: `usePanel` binds through
// useSyncExternalStore, so repeated calls on one snapshot must return the
// same reference. A fresh-object selector crashed the composer once; this
// file is the regression test for that class of bug.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const react_jsx_runtime = { jsx: (type, props, key) => ({ type, props, key }) }
const react = {
  useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
  useRef: initial => ({ current: initial }),
}
const TooltipStub = function TooltipStub() {}
const _deepseek_ai_dsh_client_ui_primitives = {
  IconBranchOutlineRegular: 'IconBranchStub',
  Tooltip: TooltipStub,
}
const moduleText = readFileSync(join(here, 'bar-component.mjs'), 'utf8')
const factory = new Function('react_jsx_runtime', 'react', '_deepseek_ai_dsh_client_ui_primitives',
  moduleText + '\n;return {dgwBarInfo, ForgeWorktreeChip}')
const { dgwBarInfo, ForgeWorktreeChip } = factory(react_jsx_runtime, react, _deepseek_ai_dsh_client_ui_primitives)

const snapshots = {
  noState: { state: null },
  none: { state: { directory: 'C:/tmp/plain', worktree: { creation: null, missing: null, created: null }, checkout: { state: 'none' } } },
  ready: { state: { directory: 'C:/repo/my-repo', worktree: { creation: null, missing: null, created: null }, checkout: { state: 'ready', checkout: { root: 'C:/repo/my-repo', branch: 'main', commit: 'a1b2c3d4e5', linked: false } } } },
  detached: { state: { directory: 'C:/repo/my-repo', worktree: { creation: null, missing: null, created: null }, checkout: { state: 'ready', checkout: { root: 'C:/repo/my-repo', branch: null, commit: 'a1b2c3d4e5', linked: true } } } },
  worktree: { state: { directory: 'C:/repo/.agents/worktrees/dsh/feat/x', worktree: { creation: null, missing: null, created: { path: 'C:/repo/.agents/worktrees/dsh/feat/x', branch: 'dsh/feat/x', baseCommit: '959b25a04b4fba29', repositoryRoot: 'C:/repo' } }, checkout: { state: 'pending' } } },
  pending: { state: { worktree: { creation: null, missing: null, created: null }, checkout: { state: 'pending' } } },
  failed: { state: { directory: 'C:/repo/broken', worktree: { creation: null, missing: null, created: null }, checkout: { state: 'failed', message: 'boom' } } },
  disconnected: { disconnected: true, state: { directory: 'C:/repo/my-repo', worktree: { creation: null, missing: null, created: null }, checkout: { state: 'ready', checkout: { root: 'C:/repo/my-repo', branch: 'main', commit: 'a1b2c3d4e5', linked: false } } } },
}

let failures = 0
for (const [name, snapshot] of Object.entries(snapshots)) {
  const a = dgwBarInfo(snapshot)
  const b = dgwBarInfo(snapshot)
  const stable = a === b
  const usePanel = selector => selector(snapshot)
  const t = key => 'T(' + key + ')'
  let rendered = null
  try {
    rendered = ForgeWorktreeChip({ usePanel, t })
  } catch (error) {
    failures++
    console.log('THROW [' + name + ']: ' + (error && error.message))
    continue
  }
  const inner = rendered !== null && rendered.type === TooltipStub ? rendered.props.children : rendered
  const summary = inner === null ? 'null'
    : inner.props.children.filter(Boolean).map(c => typeof c === 'string' ? c : (c.props.children ?? '[' + c.type + ']')).join(' | ')
  console.log((stable ? 'stable' : 'UNSTABLE!!') + ' [' + name + '] -> ' + summary)
  if (!stable) failures++
}

// Interaction & tooltip assertions
try {
  // disconnected flag rides through the memoized info and stays stable
  const a = dgwBarInfo(snapshots.disconnected)
  const b = dgwBarInfo(snapshots.disconnected)
  assert.equal(a, b, 'dgwBarInfo must stay reference-stable for the same snapshot')
  assert.equal(a.disconnected, true, 'disconnected flag must surface in the computed info')
  assert.equal(dgwBarInfo(snapshots.ready).disconnected, false, 'connected snapshots report disconnected:false')
  // rendering with a reconnect callback must not throw
  const node = ForgeWorktreeChip({
    usePanel: selector => selector(snapshots.disconnected),
    reconnect: () => {},
    t: key => 'T(' + key + ')',
  })
  assert.ok(node, 'chip renders while disconnected')
  console.log('PASS auto-reconnect plumbing (info flag, stability, render)')
} catch (error) {
  failures++
  console.log('FAIL auto-reconnect plumbing: ' + (error && error.message))
}

// Interaction & tooltip assertions
try {
  // failed state surfaces checkout.message in tooltip
  const failedNode = ForgeWorktreeChip({
    usePanel: selector => selector(snapshots.failed),
    t: key => 'T(' + key + ')',
  })
  assert.equal(failedNode.type, TooltipStub)
  assert.ok(failedNode.props.label.includes('boom'), 'failed tooltip must include checkout.message')
  assert.equal(failedNode.props.children.type, 'span')

  // clickable button when toggle is provided
  let toggledWith = null
  const readyNode = ForgeWorktreeChip({
    usePanel: selector => selector(snapshots.ready),
    useVisible: selector => selector(true),
    toggle: pressed => { toggledWith = pressed },
    t: key => 'T(' + key + ')',
  })
  assert.equal(readyNode.type, TooltipStub)
  const btn = readyNode.props.children
  assert.equal(btn.type, 'button')
  assert.equal(btn.props['aria-pressed'], true)
  btn.props.onClick()
  assert.equal(toggledWith, true)

  // right-click copies branch name and prevents default
  let prevented = false
  let copiedText = null
  const origNav = globalThis.navigator
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: text => { copiedText = text; return Promise.resolve() } } },
  })
  try {
    btn.props.onContextMenu({ preventDefault: () => { prevented = true } })
  } finally {
    if (origNav === undefined) delete globalThis.navigator
    else Object.defineProperty(globalThis, 'navigator', { configurable: true, value: origNav })
  }
  assert.equal(prevented, true)
  assert.equal(copiedText, 'main')
  console.log('interactions: ok')
} catch (error) {
  failures++
  console.log('FAIL interactions: ' + (error && error.message))
}

console.log('null snapshot: ' + (dgwBarInfo(null) === null && dgwBarInfo(undefined) === null ? 'ok' : 'BAD'))
if (failures !== 0) {
  console.log('FAILURES: ' + failures)
  process.exitCode = 1
} else {
  console.log('ALL PASS')
}
