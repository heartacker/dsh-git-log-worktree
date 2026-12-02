// The branch-chip component spliced into client.js by regenerate-client.mjs.
// Kept as readable source next to the regeneration script; the splice is a
// plain text insert before `function WorktreeProgress(`.
//
// Contract notes (see scripts/test-bar.mjs):
// - `dgwBarInfo` memoizes per snapshot in a WeakMap: `usePanel` is a
//   useSyncExternalStore binding, so the selector MUST return the same
//   reference for the same snapshot or React loops the component.
// - Children go inside the props object; the automatic jsx runtime reads a
//   third argument as a key.
function dgwFolderOf(path){
const slash=Math.max(path.lastIndexOf("/"),path.lastIndexOf("\\"));
return slash===-1?path:path.slice(slash+1)}

const dgwInfoCache=new WeakMap();

function dgwCompute(snapshot){
const state=snapshot==null?void 0:snapshot.state;
if(state==null)return null;
const worktree=state.worktree;
if(worktree!=null&&worktree.creation==null&&worktree.missing==null&&worktree.created!=null){
const created=worktree.created;
const path=String(created.path??"");
return{kind:"worktree",detached:false,branch:String(created.branch??""),folder:dgwFolderOf(path),detail:"@"+String(created.baseCommit??"").slice(0,8),linked:false,title:path}}
const checkout=state.checkout;
if(checkout==null||checkout.state==="pending")return null;
if(checkout.state==="none")return{kind:"none"};
if(checkout.state==="failed")return{kind:"failed"};
const facts=checkout.checkout;
if(facts==null||(facts.branch==null&&facts.commit==null))return{kind:"none"};
const root=String(facts.root??"");
const detached=facts.branch==null;
return{kind:"checkout",detached,branch:detached?null:String(facts.branch),folder:dgwFolderOf(root),detail:facts.commit==null?"":"@"+facts.commit,linked:facts.linked===true,title:root}
}

function dgwBarInfo(snapshot){
if(snapshot===null||snapshot===undefined)return null;
let info=dgwInfoCache.get(snapshot);
if(info===undefined){info=dgwCompute(snapshot);dgwInfoCache.set(snapshot,info)}
return info}

function dgwChipStyle(muted){
return{display:"inline-flex",alignItems:"center",gap:"4px",fontSize:"12px",lineHeight:"20px",color:muted?"var(--color-text-tertiary, rgba(128,128,128,.7))":"var(--color-text-secondary, rgba(128,128,128,.95))",maxWidth:"260px",overflow:"hidden",whiteSpace:"nowrap"}}

function ForgeWorktreeChip(props){
const info=typeof props.usePanel==="function"?props.usePanel(dgwBarInfo):null;
if(info==null)return null;
const t=typeof props.t==="function"?props.t:null;
if(info.kind==="none"||info.kind==="failed"){
const fallback=info.kind==="none"?"not a Git repository":"Git info unavailable";
const text=t===null?fallback:t(info.kind==="none"?"checkout.none":"checkout.failed");
return(0,react_jsx_runtime.jsx)("span",{"data-dgw-branch-chip":"","data-testid":"dgw-branch-chip","data-dgw-kind":info.kind,title:info.kind,style:dgwChipStyle(true),children:[
(0,react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconBranchOutlineRegular,{size:12,style:{opacity:.55}},"icon"),
(0,react_jsx_runtime.jsx)("span",{style:{opacity:.85},children:text},"text")
]})}
const branch=info.detached?(t===null?"detached":t("checkout.detached")):info.branch;
const children=[
(0,react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconBranchOutlineRegular,{size:13},"icon"),
(0,react_jsx_runtime.jsx)("span",{style:{fontFamily:"var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)"},children:branch},"branch")
];
if(info.linked)children.push((0,react_jsx_runtime.jsx)("span",{style:{opacity:.7},children:"· worktree"},"linked"));
if(info.kind==="worktree"&&info.detail!=="")children.push((0,react_jsx_runtime.jsx)("span",{style:{opacity:.55},children:info.detail},"detail"));
return(0,react_jsx_runtime.jsx)("span",{
"data-dgw-branch-chip":"","data-testid":"dgw-branch-chip","data-dgw-kind":info.linked?"linked":info.kind,
title:info.title,
style:dgwChipStyle(false),
children:children})}
