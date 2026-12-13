// Unit tests for runtime client composition (client-patch.js) and
// clientModules mounting (mountRuntimeClientBundle in index.js).
// Run: node scripts/test-client-patch.mjs
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { composeClientBundle } from '../client-patch.js'
import { mountRuntimeClientBundle } from '../index.js'

const here = dirname(fileURLToPath(import.meta.url))
const barSource = readFileSync(join(here, 'bar-component.mjs'), 'utf8')

const minimalOfficial = [
  'window.__ModuleLoader__.load({id:`@deepseek-ai/dsh-experimental-client-ui-forge`,factory:require=>{',
  'function ChangedFiles(props){const tree=(0,react.useMemo)(()=>changedFileTree(props.files),[props.files]);return[x({onClick:event=>{event.stopPropagation()}})}),(0,react_jsx_runtime.jsx)(`div`,{ref:rows,})]}',
  'function WorktreeProgress(){return null}',
  'var TAB_KIND=0;',
  'ctx.slots.inject(`shell.overlay`,()=>ctx.slots.register({name:`shell.overlay`,id:`forge-panel.toast`}));',
  '}});',
  '//# sourceMappingURL=client.js.map',
].join('\n')

// 0.3.0 session-panel build: the rows div follows the filter Input, the
// official panel registers environment rows, and TAB_KIND is gone.
const minimalOfficialV030 = [
  'window.__ModuleLoader__.load({id:`@deepseek-ai/dsh-experimental-client-ui-forge`,factory:require=>{',
  'function ChangedFiles(props){const tree=(0,react.useMemo)(()=>changedFileTree(props.files),[props.files]);return[x({onChange:changeQuery,onKeyDown:holdArrows})}),(0,react_jsx_runtime.jsx)(`div`,{ref:rows,})]}',
  'function WorktreeProgress(){return null}',
  'ctx.slots.inject(`conversation.session.panel.environment.row`,function*(){yield ctx.slots.register({name:`conversation.session.panel.environment.row`,id:`forge.checkout`})});',
  'ctx.slots.inject(`shell.overlay`,()=>ctx.slots.register({name:`shell.overlay`,id:`forge-panel.toast`}));',
  '}});',
  '//# sourceMappingURL=client.js.map',
].join('\n')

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

test('composes full client bundle in strict mode and strips sourceMappingURL', () => {
  const { code, warnings, applied } = composeClientBundle(minimalOfficial, barSource, { strict: true })
  assert.deepEqual(warnings, [])
  assert.deepEqual(applied, { treeButtons: true, branchChip: true })
  assert.ok(!code.includes('sourceMappingURL'))
  assert.ok(code.includes('id:`dsh-git-log-worktree`'))
  assert.ok(code.includes('forge-collapse-all'))
  assert.ok(code.includes('function ForgeWorktreeChip'))
  assert.ok(code.includes('id:`dsh-git-log-worktree.chip`'))
})

test('degrades gracefully with warnings when optional UI anchors change', () => {
  const reshaped = 'window.__ModuleLoader__.load({id:`@deepseek-ai/dsh-experimental-client-ui-forge`,factory:()=>{}});'
  const { code, warnings, applied } = composeClientBundle(reshaped, barSource)
  assert.ok(code.includes('id:`dsh-git-log-worktree`'))
  assert.deepEqual(applied, { treeButtons: false, branchChip: false })
  assert.equal(warnings.length, 2)
})

test('composes the 0.3.0 session-panel build: chip moves to the environment row', () => {
  const { code, warnings, applied } = composeClientBundle(minimalOfficialV030, barSource, { strict: true })
  assert.deepEqual(warnings, [])
  assert.deepEqual(applied, { treeButtons: true, branchChip: true })
  assert.ok(code.includes('id:`dsh-git-log-worktree`'))
  assert.ok(code.includes('id:`dsh-git-log-worktree.chip`'))
  assert.ok(code.includes('conversation.session.panel.environment.row`,id:`dsh-git-log-worktree.chip`,order:10'))
  assert.ok(code.includes('store.visibility?.hooks?.visible'))
  assert.ok(code.includes('reconnect:store.panel.reconnect'))
  assert.ok(!code.includes('sidebarRight.openTab'))
  assert.ok(!code.includes('conversation.session.header.utilities'))
  assert.ok(code.includes('forge-collapse-all'))
})

test('throws when official module id is missing', () => {
  assert.throws(
    () => composeClientBundle('console.log(1)', barSource),
    /official module id/,
  )
})

test('mountRuntimeClientBundle patches existing entry, intercepts reconcilePackage, and restores on dispose', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'dgw-mount-'))
  try {
    const forgeLib = join(tmp, 'dsh-experimental-client-ui-forge', 'lib')
    mkdirSync(forgeLib, { recursive: true })
    writeFileSync(join(forgeLib, 'client.js'), minimalOfficial, 'utf8')

    let composeCount = 0
    let notifyCount = 0
    const disposeHandlers = []
    const stubBuf = Buffer.from('stub')

    const cm = {
      table: new Map([
        ['dsh-git-log-worktree', {
          entry: { id: 'dsh-git-log-worktree', rev: '000000000000', url: 'plugins/??dsh-git-log-worktree/client.js&rev=000000000000' },
          bundle: stubBuf,
        }],
      ]),
      composed: null,
      compose() { composeCount++; return { count: composeCount } },
      notifyGraphChanged() { notifyCount++ },
      reconcilePackage(pkg) {
        if (pkg === 'dsh-git-log-worktree') {
          this.table.set(pkg, {
            entry: { id: pkg, rev: '000000000000', url: 'plugins/??dsh-git-log-worktree/client.js&rev=000000000000' },
            bundle: stubBuf,
          })
          return true
        }
        return false
      },
    }
    const origReconcile = cm.reconcilePackage

    const ctx = {
      logger: { warn: () => {} },
      clientModules: cm,
      inject(_deps, cb) { cb({ clientModules: cm }) },
      on(ev, fn) { if (ev === 'dispose') disposeHandlers.push(fn) },
    }

    mountRuntimeClientBundle(ctx, tmp)
    const rec = cm.table.get('dsh-git-log-worktree')
    assert.notEqual(rec.bundle, stubBuf)
    assert.ok(rec.bundle.toString('utf8').includes('function ForgeWorktreeChip'))
    assert.notEqual(rec.entry.rev, '000000000000')
    assert.equal(composeCount, 1)
    assert.equal(notifyCount, 1)

    // Subsequent reconcilePackage keeps the patched bundle and returns false (no redundant recompose).
    const changedAgain = cm.reconcilePackage('dsh-git-log-worktree')
    assert.equal(changedAgain, false)
    assert.ok(cm.table.get('dsh-git-log-worktree').bundle.toString('utf8').includes('function ForgeWorktreeChip'))
    // ...and it republishes the graph after the original reset the record to the stub.
    assert.equal(composeCount, 2)
    assert.equal(notifyCount, 2)

    // Disposal restores original reconcilePackage.
    for (const fn of disposeHandlers) fn()
    assert.equal(cm.reconcilePackage, origReconcile)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('mountRuntimeClientBundle heals a cold boot: record created after mount', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'dgw-cold-'))
  try {
    const forgeLib = join(tmp, 'dsh-experimental-client-ui-forge', 'lib')
    mkdirSync(forgeLib, { recursive: true })
    writeFileSync(join(forgeLib, 'client.js'), minimalOfficial, 'utf8')

    let composeCount = 0
    let notifyCount = 0
    const disposeHandlers = []
    const stubBuf = Buffer.from('stub')

    const cm = {
      table: new Map(),
      composed: null,
      compose() { composeCount++; return { count: composeCount } },
      notifyGraphChanged() { notifyCount++ },
      reconcilePackage(pkg) {
        if (pkg === 'dsh-git-log-worktree') {
          this.table.set(pkg, {
            entry: { id: pkg, rev: '000000000000', url: `plugins/??${pkg}/client.js&rev=000000000000` },
            bundle: stubBuf,
          })
          return true
        }
        return false
      },
    }

    const ctx = {
      logger: { warn: () => {} },
      clientModules: cm,
      inject(_deps, cb) { cb({ clientModules: cm }) },
      on(ev, fn) { if (ev === 'dispose') disposeHandlers.push(fn) },
    }

    // Mount fires while the table has no record yet (cold boot): installs
    // the interceptor, composes and publishes nothing.
    mountRuntimeClientBundle(ctx, tmp)
    assert.equal(composeCount, 0)
    assert.equal(notifyCount, 0)

    // The entry is reconciled later — through the interceptor, which must
    // patch and republish immediately instead of leaving the stub in place.
    const changed = cm.reconcilePackage('dsh-git-log-worktree')
    assert.equal(changed, true)
    const rec = cm.table.get('dsh-git-log-worktree')
    assert.ok(rec.bundle.toString('utf8').includes('function ForgeWorktreeChip'))
    assert.notEqual(rec.entry.rev, '000000000000')
    assert.equal(composeCount, 1)
    assert.equal(notifyCount, 1)

    // Disposal restores the original reconcilePackage.
    for (const fn of disposeHandlers) fn()
    assert.ok(typeof cm.reconcilePackage === 'function')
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
