/**
 * The relaxed `forgeWorktree` projection: pure fold rules, no DSH imports.
 *
 * `relaxedProjectionOf` wraps one shipped projection definition so that:
 *
 * 1. the worktree service's `plugin:worktree/created` records also apply after
 *    the Session's first step — the mid-conversation `create_worktree` path —
 *    while the pre-first-message flow keeps the shipped semantics untouched;
 * 2. every creation is remembered in a `history` field (schema-extended), so
 *    the binding can follow the Session's working directory: whichever created
 *    worktree contains the current directory is bound, and the newest one
 *    otherwise. Entering an older worktree with `working_directory` therefore
 *    re-associates the panel with it.
 *
 * @param definition - the shipped `forgeWorktree` projection definition,
 *   captured at registration time so `key`, `stateSchema`, `init`, `wire`,
 *   and `stateVersion` always follow the installed release.
 * @param hooks - the runtime pieces this pure module cannot import:
 *   `recordOf(event)` extracts a plugin record from a session event,
 *   `isCreatedRecord(record)` recognizes the worktree service's creation
 *   record, and `parseCreated(data)` returns `{ ok, value }` for its payload.
 * @param zod - the zod module resolved from the installed release, used only
 *   to extend the state schema with the `history` field.
 * @returns the substituted definition: everything shipped, plus the wrapped
 *   `apply`, the extended `stateSchema`, and a `stateVersion` two higher (the
 *   +1 form was already published without `history`, so persisted rows folded
 *   under it must not be reused under these rules; +2 keeps them refolding,
 *   and refolds back to shipped semantics once this plugin is gone).
 */

export function relaxedProjectionOf(definition, hooks, zod) {
  const shipped = definition.apply
  if (typeof shipped !== 'function') {
    throw new Error('dsh-git-log-worktree: the shipped projection has no apply function')
  }
  if (zod === undefined || typeof zod.array !== 'function') {
    throw new Error('dsh-git-log-worktree: zod could not be resolved from the installed release')
  }
  const shippedSchema = definition.stateSchema
  if (typeof shippedSchema?.extend !== 'function') {
    throw new Error('dsh-git-log-worktree: the shipped state schema cannot be extended')
  }
  const stateSchema = shippedSchema.extend({ history: zod.array(zod.any()).default([]) })
  const shippedInit = definition.init
  return {
    ...definition,
    stateVersion: definition.stateVersion + 2,
    stateSchema,
    ...(shippedInit !== undefined ? { init: (header) => ({ ...shippedInit(header), history: [] }) } : {}),
    apply: (state, event) => {
      const record = hooks.recordOf(event)
      let history = state.history ?? []
      // The shipped fold handles every event, including records it ignores.
      let next = shipped(state, event)
      if (record !== undefined && hooks.isCreatedRecord(record)) {
        // The shipped pre-first-message path: an open request that has not
        // reached a step keeps its own rules, including the request's base
        // branch in `from` and first-creation-wins.
        const official = state.request !== null && !state.stepped
        const parsed = hooks.parseCreated(record.data)
        if (parsed.ok) {
          const entry = { ...parsed.value, from: official ? state.request.from : null }
          if (!history.some(worktree => worktree.path === entry.path)) history = [...history, entry]
          // Mid-conversation: bind the newest creation. `create_worktree`
          // enters the checkout it creates, and the shipped `wire.view`
          // reports the worktree only while the Session's directory lies
          // inside it, so the association follows where the session works.
          if (!official) next = { ...next, created: entry }
        }
        // A malformed record keeps the shipped result.
      }
      // Follow the directory once the Session has stepped past the official
      // request window: bind the created worktree that contains the current
      // directory, and the newest one while the Session works elsewhere. The
      // official flow is unaffected: its own creation stays the target while
      // the Session remains inside it, because `entry.from` was recorded.
      if (next.stepped === true && history.length > 0) {
        const inside = next.cwd === null ? [] : history.filter(worktree => withinPath(worktree.path, next.cwd))
        const target = inside.length > 0 ? inside[inside.length - 1] : history[history.length - 1]
        if (next.created === null || next.created.path !== target.path) next = { ...next, created: target }
      }
      if (next !== state && next.history !== history) next = { ...next, history }
      return next
    },
  }
}

/** Whether `path` is `root` or lies below it, case-insensitively across separators. */
function withinPath(root, path) {
  if (typeof root !== 'string' || typeof path !== 'string') return false
  const a = root.toLowerCase()
  const b = path.toLowerCase()
  if (a === b) return true
  return b.startsWith(a.endsWith('\\') || a.endsWith('/') ? a : a + '\\') || b.startsWith(a.endsWith('/') || a.endsWith('\\') ? a : a + '/')
}
