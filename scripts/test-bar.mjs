// Reference-stability and rendering tests for the branch-chip component.
// Run: node scripts/test-bar.mjs
//
// The selector contract is the load-bearing part: `usePanel` binds through
// useSyncExternalStore, so repeated calls on one snapshot must return the
// same reference. A fresh-object selector crashed the composer once; this
// file is the regression test for that class of bug.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const react_jsx_runtime = { jsx: (type, props, key) => ({ type, props, key }) }
const _deepseek_ai_dsh_client_ui_primitives = { IconBranchOutlineRegular: 'IconBranchStub' }
const moduleText = readFileSync(join(here, 'bar-component.mjs'), 'utf8')
const factory = new Function('react_jsx_runtime', '_deepseek_ai_dsh_client_ui_primitives',
  moduleText + '\n;return {dgwBarInfo, ForgeWorktreeChip}')
const { dgwBarInfo, ForgeWorktreeChip } = factory(react_jsx_runtime, _deepseek_ai_dsh_client_ui_primitives)

const snapshots = {
  noState: { state: null },
  none: { state: { worktree: { creation: null, missing: null, created: null }, checkout: { state: 'none' } } },
  ready: { state: { worktree: { creation: null, missing: null, created: null }, checkout: { state: 'ready', checkout: { root: 'C:/repo/my-repo', branch: 'main', commit: 'a1b2c3d4e5', linked: false } } } },
  detached: { state: { worktree: { creation: null, missing: null, created: null }, checkout: { state: 'ready', checkout: { root: 'C:/repo/my-repo', branch: null, commit: 'a1b2c3d4e5', linked: true } } } },
  worktree: { state: { worktree: { creation: null, missing: null, created: { path: 'C:/repo/.agents/worktrees/dsh/feat/x', branch: 'dsh/feat/x', baseCommit: '959b25a04b4fba29', repositoryRoot: 'C:/repo' } }, checkout: { state: 'pending' } } },
  pending: { state: { worktree: { creation: null, missing: null, created: null }, checkout: { state: 'pending' } } },
  failed: { state: { worktree: { creation: null, missing: null, created: null }, checkout: { state: 'failed', message: 'boom' } } },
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
  const summary = rendered === null ? 'null'
    : rendered.props.children.filter(Boolean).map(c => typeof c === 'string' ? c : (c.props.children ?? '[' + c.type + ']')).join(' | ')
  console.log((stable ? 'stable' : 'UNSTABLE!!') + ' [' + name + '] -> ' + summary)
  if (!stable) failures++
}
console.log('null snapshot: ' + (dgwBarInfo(null) === null && dgwBarInfo(undefined) === null ? 'ok' : 'BAD'))
if (failures !== 0) {
  console.log('FAILURES: ' + failures)
  process.exitCode = 1
} else {
  console.log('ALL PASS')
}
