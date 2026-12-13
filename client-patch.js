/**
 * Pure runtime composer for the client bundle.
 *
 * Instead of shipping a 745KB derived copy of the official
 * `@deepseek-ai/dsh-experimental-client-ui-forge/lib/client.js`, the host
 * reads the installed release's own `client.js` at startup and passes it
 * through `composeClientBundle` in memory.
 *
 * - Module ID retagging is required (throws if the official bundle format
 *   no longer matches).
 * - Optional UI enhancements (file-tree collapse buttons, session-panel
 *   branch chip) are keyed to known official build shapes and tried
 *   newest-first; a shape whose anchors do not match exactly once degrades
 *   gracefully with structured warnings, so the Change Requests panel keeps
 *   working instead of crashing when a DSH upgrade reshapes internals.
 */

const OFFICIAL_ID = '@deepseek-ai/dsh-experimental-client-ui-forge'
const PLUGIN_ID = 'dsh-git-log-worktree'

function countOccurrences(text, needle) {
  return text.split(needle).length - 1
}

/**
 * Compose the patched client bundle from the installed official client text
 * and our branch-chip component source.
 *
 * @param {string} officialSource - UTF-8 source of shipped forge-panel `lib/client.js`.
 * @param {string} barComponentSource - UTF-8 source of `bar-component.mjs`.
 * @param {{ strict?: boolean }} [options] - When `strict` is true, missing
 *   enhancement anchors throw instead of recording warnings (useful for tests).
 * @returns {{ code: string, warnings: string[], applied: { treeButtons: boolean, branchChip: boolean } }}
 */
export function composeClientBundle(officialSource, barComponentSource, options = {}) {
  const strict = options.strict === true
  const warnings = []
  const applied = { treeButtons: false, branchChip: false }

  const warnOrThrow = (message) => {
    if (strict) throw new Error(`dsh-git-log-worktree: ${message}`)
    warnings.push(message)
  }

  // ---- 1. Drop the source-map pointer and retag the module id (required) ----
  let text = officialSource.replace(/^\/\/# sourceMappingURL=.*$\r?\n?/m, '')
  const idFrom = 'id:`' + OFFICIAL_ID + '`'
  const idCount = countOccurrences(text, idFrom)
  if (idCount !== 1) {
    throw new Error(`dsh-git-log-worktree: official module id: expected 1 occurrence, found ${idCount}`)
  }
  text = text.split(idFrom).join('id:`' + PLUGIN_ID + '`')

  // ---- 2. File-tree collapse/expand buttons inside ChangedFiles (graceful) ----
  const anchorFn = 'function ChangedFiles(props){const tree=(0,react.useMemo)(()=>changedFileTree(props.files),[props.files]);'
  // The rows container follows a different sibling per official build
  // shape; try each known (stop, rows) pair, newest first.
  const rowsAnchors = [
    ['onChange:changeQuery,onKeyDown:holdArrows})}),', '(0,react_jsx_runtime.jsx)(`div`,{ref:rows,'],
    ['event.stopPropagation()}})}),', '(0,react_jsx_runtime.jsx)(`div`,{ref:rows,'],
  ]
  if (countOccurrences(text, anchorFn) === 1) {
    const helper = 'function forgeTreeDirectories(nodes,out){for(const node of nodes){if(node.kind===`directory`){out.push(node.path);forgeTreeDirectories(node.children,out)}}return out}'
    const buttonStyle = 'style:{flex:1,boxSizing:`border-box`,height:`22px`,minWidth:0,padding:`0 6px`,border:`0.5px solid var(--dsw-alias-border-l3)`,borderRadius:`var(--dsw-radius-sm)`,background:`transparent`,color:`var(--dsw-alias-label-secondary)`,font:`inherit`,fontSize:`11px`,lineHeight:`20px`,whiteSpace:`nowrap`,cursor:`pointer`}'
    const buttonsRow = '(0,react_jsx_runtime.jsx)(`div`,{style:{display:`flex`,gap:`4px`,padding:`0 8px 6px`},children:tree.length>0?['
      + '(0,react_jsx_runtime.jsx)(`button`,{key:`forge-collapse-all`,type:`button`,' + buttonStyle + ',title:props.t(`diff.collapseAll`),'
      + 'onClick:()=>{for(const path of forgeTreeDirectories(tree,[]))if(props.state.collapsed[path]!==true)props.toggle(path)},children:props.t(`diff.collapseAll`)}),'
      + '(0,react_jsx_runtime.jsx)(`button`,{key:`forge-expand-all`,type:`button`,' + buttonStyle + ',title:props.t(`diff.expandAll`),'
      + 'onClick:()=>{for(const path of forgeTreeDirectories(tree,[]))if(props.state.collapsed[path]===true)props.toggle(path)},children:props.t(`diff.expandAll`)})'
      + ']:null}),'
    const rowsAnchor = rowsAnchors.find(([stop, rows]) => countOccurrences(text, stop + rows) === 1)
    if (rowsAnchor === undefined) {
      warnOrThrow('ChangedFiles rows anchor mismatch; skipped file-tree collapse/expand buttons')
    } else {
      const [stop, rows] = rowsAnchor
      text = text
        .replace(anchorFn, helper + anchorFn)
        .replace(stop + rows, stop + buttonsRow + rows)
      applied.treeButtons = true
    }
  } else {
    warnOrThrow('ChangedFiles anchor mismatch; skipped file-tree collapse/expand buttons')
  }

  // ---- 3. Branch chip component + slot registration (graceful) ----
  const component = barComponentSource.replace(/\r\n/g, '\n')
  const anchorProgress = 'function WorktreeProgress('
  const overlayAnchor = 'ctx.slots.inject(`shell.overlay`,()=>ctx.slots.register({name:`shell.overlay`,id:`forge-panel.toast`'
  // The chip's home slot differs per panel generation; detect the build by
  // a string only that generation's official client carries.
  const chipShapes = [
    {
      // 0.3.0 session panel: environment rows beside forge.checkout.
      marker: 'conversation.session.panel.environment.row',
      reg: 'ctx.slots.inject(`conversation.session.panel.environment.row`,()=>ctx.slots.register({name:`conversation.session.panel.environment.row`,id:`dsh-git-log-worktree.chip`,order:10,locale:NS,inject:sessionId=>{const store=storesOf(sessionId);return{sessionId,hooks:{panel:store.panel.hooks.panel,visible:store.visibility?.hooks?.visible},reconnect:store.panel.reconnect}}},ForgeWorktreeChip));',
    },
    {
      // 0.2.x session header: the changes pane was a sidebar-right tab.
      marker: 'TAB_KIND',
      reg: 'ctx.slots.inject(`conversation.session.header.utilities`,()=>ctx.slots.register({name:`conversation.session.header.utilities`,id:`dsh-git-log-worktree.chip`,order:-7,locale:NS,inject:sessionId=>{const store=storesOf(sessionId);return{sessionId,hooks:{panel:store.panel.hooks.panel,visible:store.visibility.hooks.visible},toggle:visible=>{if(!visible){ctx.sidebarRight.openTab(TAB_KIND);return}const tab=ctx.sidebarRight.tabsIn(sessionId).find(tab=>tab.kind===TAB_KIND);if(tab===void 0)return;ctx.sidebarRight.hide(tab.id)}}}},ForgeWorktreeChip));',
    },
  ]
  if (!component.includes('function dgwFolderOf') || !component.includes('function ForgeWorktreeChip')) {
    warnOrThrow('bar-component.mjs malformed; skipped branch chip')
  } else if (countOccurrences(text, anchorProgress) === 1 && countOccurrences(text, overlayAnchor) === 1) {
    const chipShape = chipShapes.find(shape => countOccurrences(text, shape.marker) > 0)
    if (chipShape === undefined) {
      warnOrThrow('no known chip slot in this official build; skipped branch chip')
    } else {
      text = text
        .replace(anchorProgress, component + '\n' + anchorProgress)
        .replace(overlayAnchor, chipShape.reg + overlayAnchor)
      applied.branchChip = true
    }
  } else {
    warnOrThrow('WorktreeProgress or shell.overlay anchor mismatch; skipped branch chip')
  }

  return { code: text, warnings, applied }
}
