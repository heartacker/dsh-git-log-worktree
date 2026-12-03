// Runtime-composed client entry stub.
// At host startup, index.js reads the installed
// @deepseek-ai/dsh-experimental-client-ui-forge/lib/client.js, composes the
// patched bundle in memory via client-patch.js, and mounts it into
// ctx.clientModules — so this package never ships a static 745KB copy.
window.__ModuleLoader__.load({
  id: 'dsh-git-log-worktree',
  factory: () => ({ apply() {} }),
})
