#!/usr/bin/env node
/**
 * Regenerate client.js from the installed official panel build.
 *
 * client.js is a derived copy of
 * `<install scope>/dsh-experimental-client-ui-forge/lib/client.js` with a
 * fixed set of text patches. This script reproduces the whole chain from a
 * fresh official copy, so a DSH upgrade needs only:
 *
 *   node scripts/regenerate-client.mjs          # overwrite client.js
 *   node scripts/test-bar.mjs                   # regression tests
 *   node --check client.js (or the syntax check you prefer)
 *   dsh plugin remove dsh-git-log-worktree && dsh plugin install file:...
 *
 * Dry run: node scripts/regenerate-client.mjs --out client.new.js
 *
 * Every anchor must match exactly once; any mismatch aborts before writing,
 * so an upstream reshape fails loudly here instead of shipping a broken
 * bundle.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const OFFICIAL = '@deepseek-ai/dsh-experimental-client-ui-forge'
const TAG = 'dsh-git-log-worktree'

/** Locate the shipped @deepseek-ai scope of the running installation. */
function shippedScope() {
  const candidates = []
  const managed = process.env.DSH_INSTALL_DIR
  if (typeof managed === 'string' && managed !== '') candidates.push(dirname(managed))
  if (typeof process.resourcesPath === 'string' && process.resourcesPath !== '') {
    candidates.push(join(process.resourcesPath, 'app.asar', 'dsh', 'node_modules', '@deepseek-ai'))
  }
  for (const scope of candidates) {
    if (existsSync(join(scope, 'dsh-experimental-client-ui-forge', 'package.json'))) return scope
  }
  throw new Error('cannot locate the shipped @deepseek-ai packages (set DSH_INSTALL_DIR)')
}

/** Require `needle` to appear exactly `count` times (default 1). */
function expectCount(text, needle, label, count = 1) {
  const actual = text.split(needle).length - 1
  if (actual !== count) throw new Error(`${label}: expected ${count} occurrence(s), found ${actual}`)
}

const source = join(shippedScope(), 'dsh-experimental-client-ui-forge', 'lib', 'client.js')
let text = readFileSync(source, 'utf8')

// ---- 1. Drop the source-map pointer and retag the module id ----
text = text.replace(/^\/\/# sourceMappingURL=.*$\r?\n?/m, '')
const idFrom = 'id:`' + OFFICIAL + '`'
expectCount(text, idFrom, 'official module id')
text = text.split(idFrom).join('id:`' + TAG + '`')

// ---- 2. File-tree collapse/expand buttons inside ChangedFiles ----
const anchorFn = 'function ChangedFiles(props){const tree=(0,react.useMemo)(()=>changedFileTree(props.files),[props.files]);'
expectCount(text, anchorFn, 'ChangedFiles function anchor')
const helper = 'function forgeTreeDirectories(nodes,out){for(const node of nodes){if(node.kind===`directory`){out.push(node.path);forgeTreeDirectories(node.children,out)}}return out}'

const anchorRows = 'event.stopPropagation()}})}),(0,react_jsx_runtime.jsx)(`div`,{ref:rows,'
expectCount(text, anchorRows, 'rows anchor')
const buttonStyle = 'style:{flex:1,boxSizing:`border-box`,height:`22px`,minWidth:0,padding:`0 6px`,border:`0.5px solid var(--dsw-alias-border-l3)`,borderRadius:`var(--dsw-radius-sm)`,background:`transparent`,color:`var(--dsw-alias-label-secondary)`,font:`inherit`,fontSize:`11px`,lineHeight:`20px`,whiteSpace:`nowrap`,cursor:`pointer`}'
const buttonsRow = '(0,react_jsx_runtime.jsx)(`div`,{style:{display:`flex`,gap:`4px`,padding:`0 8px 6px`},children:tree.length>0?['
  + '(0,react_jsx_runtime.jsx)(`button`,{key:`forge-collapse-all`,type:`button`,' + buttonStyle + ',title:props.t(`diff.collapseAll`),'
  + 'onClick:()=>{for(const path of forgeTreeDirectories(tree,[]))if(props.state.collapsed[path]!==true)props.toggle(path)},children:props.t(`diff.collapseAll`)}),'
  + '(0,react_jsx_runtime.jsx)(`button`,{key:`forge-expand-all`,type:`button`,' + buttonStyle + ',title:props.t(`diff.expandAll`),'
  + 'onClick:()=>{for(const path of forgeTreeDirectories(tree,[]))if(props.state.collapsed[path]===true)props.toggle(path)},children:props.t(`diff.expandAll`)})'
  + ']:null}),'
text = text
  .replace(anchorFn, helper + anchorFn)
  .replace(anchorRows, 'event.stopPropagation()}})}),' + buttonsRow + '(0,react_jsx_runtime.jsx)(`div`,{ref:rows,')

// ---- 3. Branch chip component before WorktreeProgress ----
const component = readFileSync(join(here, 'bar-component.mjs'), 'utf8').replace(/\r\n/g, '\n')
if (!component.includes('function dgwFolderOf') || !component.includes('function ForgeWorktreeChip')) {
  throw new Error('bar-component.mjs malformed')
}
const anchorProgress = 'function WorktreeProgress('
expectCount(text, anchorProgress, 'WorktreeProgress anchor')
text = text.replace(anchorProgress, component + '\n' + anchorProgress)

// ---- 4. Branch chip registration in the session header ----
const overlayAnchor = 'ctx.slots.inject(`shell.overlay`,()=>ctx.slots.register({name:`shell.overlay`,id:`forge-panel.toast`'
expectCount(text, overlayAnchor, 'shell.overlay anchor')
const chipReg = 'ctx.slots.inject(`conversation.session.header.utilities`,()=>ctx.slots.register({name:`conversation.session.header.utilities`,id:`dsh-git-log-worktree.chip`,order:-7,locale:NS,inject:sessionId=>({hooks:{panel:storesOf(sessionId).panel.hooks.panel}})},ForgeWorktreeChip));'
text = text.replace(overlayAnchor, chipReg + overlayAnchor)

// ---- 5. Postconditions, then write ----
for (const [needle, label] of [
  ['forgeTreeDirectories', 'tree helper'],
  ['forge-collapse-all', 'collapse button'],
  ['function ForgeWorktreeChip', 'chip component'],
  ['id:`dsh-git-log-worktree.chip`', 'chip registration'],
  ['id:`' + TAG + '`', 'retagged id'],
]) {
  if (!text.includes(needle)) throw new Error(`postcondition failed: ${label} missing`)
}
const outIndex = process.argv.indexOf('--out')
let out = join(root, 'client.js')
if (outIndex !== -1) {
  const value = process.argv[outIndex + 1]
  if (!value || value.startsWith('-')) throw new Error('--out requires a file path')
  out = value
}
writeFileSync(out, text, 'utf8')
console.log(`regenerated ${out} (${text.length} bytes) from ${source}`)
console.log('next: node scripts/test-bar.mjs, then a syntax check (node --check), then reinstall')
