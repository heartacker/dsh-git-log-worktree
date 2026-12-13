// The branch-chip component spliced into client.js at runtime by client-patch.js.
// Kept as readable source; the splice is a plain text insert before
// `function WorktreeProgress(`.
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
let dgwStyleInjected=false;

function dgwEnsureStyle(){
if(dgwStyleInjected||typeof document==="undefined")return;
dgwStyleInjected=true;
if(document.getElementById("dgw-branch-chip-style")!=null)return;
const el=document.createElement("style");
el.id="dgw-branch-chip-style";
el.textContent=
".dgw-branch-chip{display:inline-flex;align-items:center;gap:4px;min-height:28px;padding:3px 6px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;font-family:var(--dsw-font-family);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);max-width:320px;overflow:hidden;white-space:nowrap;box-sizing:border-box}"+
".dgw-branch-chip[data-dgw-muted='true']{color:var(--dsw-alias-label-tertiary);cursor:default}"+
"button.dgw-branch-chip{cursor:pointer;transition:background-color 120ms ease,color 120ms ease}"+
"button.dgw-branch-chip:focus-visible,button.dgw-branch-chip[aria-pressed='true'],button.dgw-branch-chip[aria-expanded='true']{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover);outline:none}"+
"@media (hover:hover){button.dgw-branch-chip:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}}"+
".dgw-branch-chip-text{min-width:0;overflow:hidden;text-overflow:ellipsis}"+
".dgw-branch-chip-repo{flex:0 1 auto;min-width:0;max-width:136px;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-primary);font-weight:500}"+
".dgw-branch-chip-code{font-family:var(--ds-font-family-code)}"+
".dgw-branch-chip-meta{flex:none;color:var(--dsw-alias-label-tertiary)}"+
".dgw-branch-chip-detail{flex:none;font-family:var(--ds-font-family-code);font-size:11px;color:var(--dsw-alias-label-tertiary)}"+
".dgw-branch-chip-caret{flex:none;font-size:10px;opacity:.7;margin-left:1px}"+
".dgw-repo-menu{position:fixed;z-index:1200;width:300px;max-width:calc(100vw - 16px);padding:6px;background:var(--dsw-alias-bg-base,#fff);border:0.5px solid var(--dsw-alias-border-l3,rgba(128,128,128,.28));border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.16);font-family:var(--dsw-font-family);color:var(--dsw-alias-label-primary)}"+
".dgw-repo-menu-head{display:flex;align-items:center;gap:4px;padding:2px 2px 6px;border-bottom:0.5px solid var(--dsw-alias-border-l3,rgba(128,128,128,.2));margin-bottom:4px}"+
".dgw-repo-head-btn{height:24px;padding:0 8px;border:0.5px solid var(--dsw-alias-border-l3,rgba(128,128,128,.28));border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;line-height:1;display:inline-flex;align-items:center;gap:4px;cursor:pointer;white-space:nowrap}"+
".dgw-repo-head-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}"+
".dgw-repo-head-btn[data-on='true']{background:var(--dsw-alias-state-business-primary,#4d6bfe);border-color:transparent;color:var(--dsw-alias-bg-base,#fff)}"+
".dgw-repo-head-spacer{flex:1}"+
".dgw-repo-list{max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:1px}"+
".dgw-repo-item{display:flex;align-items:center;gap:6px;width:100%;min-height:30px;padding:4px 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:pointer}"+
".dgw-repo-item:hover{background:var(--dsw-alias-interactive-bg-hover)}"+
".dgw-repo-item[data-active='true']{background:var(--dsw-alias-interactive-bg-hover)}"+
".dgw-repo-check{width:12px;flex:none;color:var(--dsw-alias-state-business-primary,#4d6bfe);font-size:12px}"+
".dgw-repo-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"+
".dgw-repo-branch{flex:0 1 auto;max-width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--ds-font-family-code);font-size:11px;padding:1px 5px;border-radius:4px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}"+
".dgw-repo-time{flex:none;font-size:10px;color:var(--dsw-alias-label-tertiary)}"+
"@container (max-width:460px){.dgw-branch-chip{width:28px;height:28px;padding:0;justify-content:center}.dgw-branch-chip .dgw-branch-chip-text,.dgw-branch-chip .dgw-branch-chip-repo,.dgw-branch-chip .dgw-branch-chip-meta,.dgw-branch-chip .dgw-branch-chip-detail,.dgw-branch-chip .dgw-branch-chip-caret{display:none}}";
(document.head||document.documentElement).appendChild(el)}

function dgwCompute(snapshot){
const state=snapshot==null?void 0:snapshot.state;
if(state==null)return null;
const directory=typeof state.directory==="string"?state.directory:"";
const worktree=state.worktree;
if(worktree!=null&&worktree.creation==null&&worktree.missing==null&&worktree.created!=null){
const created=worktree.created;
const path=String(created.path??"");
 return{kind:"worktree",detached:false,branch:String(created.branch??""),folder:dgwFolderOf(path),detail:"@"+String(created.baseCommit??"").slice(0,8),linked:false,title:path,error:"",disconnected:snapshot.disconnected===true}}
const checkout=state.checkout;
if(checkout==null||checkout.state==="pending")return null;
 if(checkout.state==="none")return{kind:"none",title:directory,error:"",disconnected:snapshot.disconnected===true};
 if(checkout.state==="failed")return{kind:"failed",title:directory,error:typeof checkout.message==="string"?checkout.message:"",disconnected:snapshot.disconnected===true};
const facts=checkout.checkout;
if(facts==null||(facts.branch==null&&facts.commit==null))return{kind:"none",title:directory,error:""};
const root=String(facts.root??"");
const detached=facts.branch==null;
 return{kind:"checkout",detached,branch:detached?null:String(facts.branch),folder:dgwFolderOf(root),detail:facts.commit==null?"":"@"+facts.commit,linked:facts.linked===true,title:root,error:"",disconnected:snapshot.disconnected===true}
}

function dgwBarInfo(snapshot){
if(snapshot===null||snapshot===undefined)return null;
let info=dgwInfoCache.get(snapshot);
if(info===undefined){info=dgwCompute(snapshot);dgwInfoCache.set(snapshot,info)}
return info}

function dgwIsZh(text){
return typeof text==="string"&&/[\u4e00-\u9fff]/.test(text)}

function dgwRelativeTime(ms,zh){
if(!ms||ms<=0)return"";
const sec=Math.max(0,Math.floor((Date.now()-ms)/1000));
if(sec<60)return zh?"刚刚":"now";
const min=Math.floor(sec/60);
if(min<60)return min+"m";
const hr=Math.floor(min/60);
if(hr<24)return hr+"h";
const day=Math.floor(hr/24);
return day+"d"}

function dgwWrapTooltip(label,node){
const Tooltip=_deepseek_ai_dsh_client_ui_primitives.Tooltip;
if(typeof Tooltip==="function"||typeof Tooltip==="object"&&Tooltip!==null){
return(0,react_jsx_runtime.jsx)(Tooltip,{label,side:"bottom",children:node})}
return node}

function ForgeWorktreeChip(props){
dgwEnsureStyle();
const info=typeof props.usePanel==="function"?props.usePanel(dgwBarInfo):null;
const pressed=typeof props.useVisible==="function"?props.useVisible(current=>current):false;
const reconnect=typeof props.reconnect==="function"?props.reconnect:null;
const[copied,setCopied]=(0,react.useState)(false);
const[multi,setMulti]=(0,react.useState)(null);
const[menuOpen,setMenuOpen]=(0,react.useState)(false);
const[menuPos,setMenuPos]=(0,react.useState)({top:44,left:12});
const chipRef=(0,react.useRef)(null);
const menuRef=(0,react.useRef)(null);
const timerRef=(0,react.useRef)(null);
const reconnectAttempts=(0,react.useRef)(0);
const sessionId=typeof props.sessionId==="string"?props.sessionId:"";
const infoTitle=info==null?"":(info.title||"");
const disconnected=info!=null&&info.disconnected===true;

(0,react.useEffect)(()=>()=>{if(timerRef.current!==null)clearTimeout(timerRef.current)},[]);

// The panel marks itself disconnected when its live stream to the host ends
// (host restart, plugin reload, Remote error) and only offers a manual
// retry. Auto-reconnect from here with capped exponential backoff; the
// counter resets as soon as a frame arrives (disconnected flips false).
(0,react.useEffect)(()=>{
if(!reconnect||!disconnected)return;
if(reconnectAttempts.current>=5)return;
const delay=Math.min(30000,2000*2**reconnectAttempts.current);
const timer=setTimeout(()=>{reconnectAttempts.current+=1;try{reconnect()}catch(error){}},delay);
return()=>clearTimeout(timer)},[reconnect,disconnected]);
(0,react.useEffect)(()=>{if(!disconnected)reconnectAttempts.current=0},[disconnected]);

(0,react.useEffect)(()=>{
if(sessionId===""||typeof fetch!=="function")return;
let alive=true;
fetch("dsh-git-log-worktree/repos?sessionId="+encodeURIComponent(sessionId))
.then(r=>r.ok?r.json():null)
.then(data=>{if(alive&&data&&typeof data==="object")setMulti(data)})
.catch(()=>{});
return()=>{alive=false}},[sessionId,infoTitle]);

(0,react.useEffect)(()=>{
if(!menuOpen||typeof document==="undefined")return;
const onDown=e=>{
if(menuRef.current&&menuRef.current.contains(e.target))return;
if(chipRef.current&&chipRef.current.contains(e.target))return;
setMenuOpen(false)};
const onKey=e=>{if(e.key==="Escape")setMenuOpen(false)};
document.addEventListener("mousedown",onDown,true);
document.addEventListener("keydown",onKey,true);
return()=>{
document.removeEventListener("mousedown",onDown,true);
document.removeEventListener("keydown",onKey,true)}},[menuOpen]);

if(info==null)return null;
const t=typeof props.t==="function"?props.t:null;
if(info.kind==="none"||info.kind==="failed"){
const fallback=info.kind==="none"?"not a Git repository":"Git info unavailable";
const text=t===null?fallback:t(info.kind==="none"?"checkout.none":"checkout.failed");
const detail=info.kind==="failed"&&info.error!==""?info.error:info.title;
const tip=detail!==""?text+" — "+detail:text;
const node=(0,react_jsx_runtime.jsx)("span",{
className:"dgw-branch-chip",
"data-dgw-branch-chip":"","data-testid":"dgw-branch-chip","data-dgw-kind":info.kind,"data-dgw-muted":"true",
title:tip,
children:[
(0,react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconBranchOutlineRegular,{size:12,style:{flex:"none",opacity:.7}},"icon"),
(0,react_jsx_runtime.jsx)("span",{className:"dgw-branch-chip-text",children:text},"text")
]});
return dgwWrapTooltip(tip,node)}

const detachedLabel=t===null?"detached":t("checkout.detached");
const branch=info.detached?detachedLabel:info.branch;
const zh=dgwIsZh(detachedLabel)||(typeof document!=="undefined"&&/^zh/i.test(document.documentElement.lang||""));
const isMulti=multi!=null&&multi.multiRepo===true&&Array.isArray(multi.repos)&&multi.repos.length>0;
const activeItem=isMulti?(multi.repos.find(r=>r.active)||multi.repos[0]):null;
const copyValue=info.detached?(info.detail!==""?info.detail.slice(1):info.title):info.branch;

const tipLines=[];
if(isMulti&&activeItem!=null)tipLines.push(activeItem.name+(multi.autoFollow?(zh?" (自动跟随)":" (auto-follow)"):(zh?" (已锁定)":" (pinned)")));
if(info.title!=="")tipLines.push(info.title);
if(info.detail!==""&&info.kind==="checkout")tipLines.push((branch||"HEAD")+" "+info.detail);
if(isMulti){
tipLines.push(zh?"左键切换子仓库 · 右键复制分支":"Click to switch repo · Right-click to copy branch")}
else if(typeof props.toggle==="function"){
tipLines.push(zh?"左键打开变更面板 · 右键复制分支":"Click to toggle panel · Right-click to copy branch")}
const tip=tipLines.join("\n")||branch;

const refreshRepos=()=>{
if(sessionId===""||typeof fetch!=="function")return;
fetch("dsh-git-log-worktree/repos?sessionId="+encodeURIComponent(sessionId)+"&refresh=1")
.then(r=>r.ok?r.json():null)
.then(data=>{if(data&&typeof data==="object")setMulti(data)})
.catch(()=>{})};

const postRepoAction=payload=>{
if(sessionId===""||typeof fetch!=="function")return;
fetch("dsh-git-log-worktree/repos",{
method:"POST",
headers:{"content-type":"application/json"},
body:JSON.stringify({sessionId,...payload})
}).then(r=>r.ok?r.json():null)
.then(data=>{if(data&&typeof data==="object")setMulti(data)})
.catch(()=>{})};

const onClick=()=>{
if(isMulti){
if(!menuOpen&&chipRef.current&&typeof chipRef.current.getBoundingClientRect==="function"){
const rect=chipRef.current.getBoundingClientRect();
const vw=typeof window!=="undefined"?window.innerWidth:1200;
const left=Math.max(8,Math.min(rect.left,vw-308));
setMenuPos({top:rect.bottom+6,left})}
setMenuOpen(!menuOpen);
return}
if(typeof props.toggle==="function")props.toggle(pressed)};

const onContextMenu=copyValue!==""?event=>{
event.preventDefault();
const cb=typeof navigator!=="undefined"?navigator.clipboard:void 0;
if(cb!=null&&typeof cb.writeText==="function"){
cb.writeText(copyValue).then(()=>{
setCopied(true);
if(timerRef.current!==null)clearTimeout(timerRef.current);
timerRef.current=setTimeout(()=>{timerRef.current=null;setCopied(false)},1500)},()=>{})}}:void 0;

const children=[
(0,react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconBranchOutlineRegular,{size:13,style:{flex:"none"}},"icon")
];
if(isMulti&&activeItem!=null){
children.push((0,react_jsx_runtime.jsx)("span",{className:"dgw-branch-chip-repo",children:activeItem.name},"repo"));
children.push((0,react_jsx_runtime.jsx)("span",{className:"dgw-branch-chip-meta",children:"·"},"sep"))}
children.push((0,react_jsx_runtime.jsx)("span",{className:info.detached?"dgw-branch-chip-text":"dgw-branch-chip-text dgw-branch-chip-code",children:branch},"branch"));
if(info.linked)children.push((0,react_jsx_runtime.jsx)("span",{className:"dgw-branch-chip-meta",children:"· worktree"},"linked"));
if(info.kind==="worktree"&&info.detail!=="")children.push((0,react_jsx_runtime.jsx)("span",{className:"dgw-branch-chip-detail",children:info.detail},"detail"));
if(copied)children.push((0,react_jsx_runtime.jsx)("span",{className:"dgw-branch-chip-meta",children:"✓"},"copied"));
if(isMulti)children.push((0,react_jsx_runtime.jsx)("span",{className:"dgw-branch-chip-caret",children:"▾"},"caret"));

const interactive=isMulti||typeof props.toggle==="function";
const tag=interactive?"button":"span";
const buttonNode=(0,react_jsx_runtime.jsx)(tag,{
ref:chipRef,
...(tag==="button"?{type:"button","aria-pressed":!isMulti&&pressed,"aria-expanded":isMulti?menuOpen:void 0,"aria-label":tip}:{}),
className:"dgw-branch-chip",
"data-dgw-branch-chip":"","data-testid":"dgw-branch-chip","data-dgw-kind":info.linked?"linked":info.kind,
title:tip,
onClick:interactive?onClick:void 0,
onContextMenu,
children:children});

const wrapped=menuOpen?buttonNode:dgwWrapTooltip(tip,buttonNode);
if(!menuOpen||!isMulti)return wrapped;

const menuContent=(0,react_jsx_runtime.jsx)("div",{
ref:menuRef,
className:"dgw-repo-menu",
role:"menu",
style:{top:menuPos.top+"px",left:menuPos.left+"px"},
children:[
(0,react_jsx_runtime.jsx)("div",{className:"dgw-repo-menu-head",children:[
typeof props.toggle==="function"?(0,react_jsx_runtime.jsx)("button",{
type:"button",className:"dgw-repo-head-btn",
onClick:()=>{setMenuOpen(false);props.toggle(pressed)},
children:pressed?(zh?"收起面板":"Hide panel"):(zh?"变更面板":"Changes")},"panel"):null,
(0,react_jsx_runtime.jsx)("button",{
type:"button",className:"dgw-repo-head-btn","data-on":multi.autoFollow?"true":"false",
title:zh?"自动跟随本会话最近操作的仓库":"Automatically follow the most recently touched repo",
onClick:()=>{postRepoAction({action:"auto-follow",enabled:!multi.autoFollow})},
children:zh?"自动跟随":"Auto-follow"},"autofollow"),
(0,react_jsx_runtime.jsx)("span",{className:"dgw-repo-head-spacer"},"sp"),
(0,react_jsx_runtime.jsx)("button",{
type:"button",className:"dgw-repo-head-btn",
title:zh?"重新扫描子仓库":"Rescan repositories",
onClick:refreshRepos,
children:"↻"},"refresh")
]},"head"),
(0,react_jsx_runtime.jsx)("div",{className:"dgw-repo-list",children:multi.repos.map(item=>(0,react_jsx_runtime.jsx)("button",{
type:"button",
className:"dgw-repo-item",
"data-active":item.active?"true":"false",
title:item.path,
onClick:()=>{postRepoAction({action:"select",repo:item.path});setMenuOpen(false)},
children:[
(0,react_jsx_runtime.jsx)("span",{className:"dgw-repo-check",children:item.active?"✓":""},"chk"),
(0,react_jsx_runtime.jsx)("span",{className:"dgw-repo-name",children:item.name},"nm"),
item.branch?(0,react_jsx_runtime.jsx)("span",{className:"dgw-repo-branch",children:item.branch},"br"):null,
item.mtimeMs?(0,react_jsx_runtime.jsx)("span",{className:"dgw-repo-time",children:dgwRelativeTime(item.mtimeMs,zh)},"tm"):null
]},item.path))},"list")
]});

const portal=typeof react_dom!=="undefined"&&typeof react_dom.createPortal==="function"&&typeof document!=="undefined"
?react_dom.createPortal(menuContent,document.body)
:menuContent;

return(0,react_jsx_runtime.jsx)(react.Fragment,{children:[wrapped,portal]})}
