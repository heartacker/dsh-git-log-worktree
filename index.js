/**
 * Host half of the worktree-bind bundle.
 *
 * The shipped change-request panel (`@deepseek-ai/dsh-experimental-client-ui-forge`)
 * associates a Git worktree with a Session only when the worktree was
 * requested before the Session's first message: its `forgeWorktree`
 * projection ignores `request` records after the first `turn/start` and
 * `created` records after the first `step/start`. The worktree service,
 * however, appends a `plugin:worktree/created` record for EVERY creation,
 * including the model's mid-conversation `create_worktree` tool calls.
 *
 * This bundle replaces the panel row with the shipped
 * `ForgePanelController` plus one substituted rule: as the controller
 * registers its `forgeWorktree` projection during service init, the
 * definition's `apply` is wrapped so those mid-conversation records also
 * bind (see `./relax.js`).
 *
 * Profile-installed packages cannot import `@deepseek-ai/*` packages
 * statically — Node resolves from the linked workspace directory — so this
 * module resolves them through the running Loader's own module importer
 * against the DSH installation, which also guarantees the same module
 * instances (and therefore the same `Service.init` symbol) the runtime uses.
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { relaxedProjectionOf } from './relax.js'

export const inject = ['loader']

const PROJECTION_KEY = 'forgeWorktree'

/**
 * Locate the shipped `@deepseek-ai` package scope of the running
 * installation, preferring the harness-managed variable and falling back to
 * the packaged Desktop layout.
 * @returns absolute directory containing the shipped `@deepseek-ai/*` packages.
 */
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
  throw new Error(
    'dsh-git-log-worktree: cannot locate the shipped @deepseek-ai packages '
    + '(neither DSH_INSTALL_DIR nor the Electron resources layout matched this installation)',
  )
}

/**
 * The `./`-relative file an exported subpath resolves to, from the package's
 * own manifest — the no-internals fallback's best effort at the entry URL.
 * @param scope - shipped package scope.
 * @param name - package name.
 * @param sub - exported subpath, defaulting to the package root.
 * @returns the export target as a file URL.
 */
function entryUrlOf(scope, name, sub = '.') {
  const dir = join(dirname(scope), name)
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  const exported = manifest.exports?.[sub]
  const target = typeof exported === 'string' ? exported : exported?.default
  if (typeof target !== 'string') throw new Error(`dsh-git-log-worktree: ${name} exports no "${sub}" target`)
  return pathToFileURL(join(dir, target)).href
}

/**
 * Import one shipped package with the running Loader's internal importer,
 * anchored inside the installation so bare specifiers resolve there; fall
 * back to the manifest-derived file URL when no internal loader exists.
 * @param loader - the Loader service, if present.
 * @param scope - shipped package scope.
 * @param name - package name.
 * @returns the module namespace.
 */
async function importShipped(loader, scope, name) {
  const internal = loader?.internal
  if (internal !== undefined && typeof internal.import === 'function') {
    const parent = pathToFileURL(join(scope, 'dsh', 'package.json')).href
    try {
      return await internal.import(name, parent, {})
    } catch (withAttributes) {
      try {
        return await internal.import(name, parent)
      } catch (withoutAttributes) {
        throw new Error(
          `dsh-git-log-worktree: the Loader could not import ${name}: ${withoutAttributes instanceof Error ? withoutAttributes.message : String(withoutAttributes)}`,
          { cause: withAttributes },
        )
      }
    }
  }
  return await import(entryUrlOf(scope, name))
}

export async function apply(ctx, config) {
  const scope = shippedScope()
  const [panelModule, worktreeModule, sessionModule, cordisModule, zodModule] = await Promise.all([
    importShipped(ctx.loader, scope, '@deepseek-ai/dsh-experimental-client-ui-forge'),
    importShipped(ctx.loader, scope, '@deepseek-ai/dsh-experimental-worktree'),
    importShipped(ctx.loader, scope, '@deepseek-ai/dsh-session'),
    importShipped(ctx.loader, scope, '@deepseek-ai/cordis'),
    importShipped(ctx.loader, scope, 'zod'),
  ])

  const ForgePanelController = panelModule.default ?? panelModule
  const { Service } = cordisModule
  const { CREATED_RECORD, createdWorktreeSchema } = worktreeModule
  const { pluginRecordOf } = sessionModule
  const zod = zodModule.z ?? zodModule.default ?? zodModule
  if (typeof ForgePanelController !== 'function') throw new Error('dsh-git-log-worktree: the shipped panel default export is not a class')
  if (typeof Service?.init !== 'symbol') throw new Error('dsh-git-log-worktree: the shipped cordis exposes no Service.init symbol')
  if (typeof CREATED_RECORD !== 'string' || typeof createdWorktreeSchema?.safeParse !== 'function') {
    throw new Error('dsh-git-log-worktree: the shipped worktree package exports no creation record constants')
  }
  if (typeof pluginRecordOf !== 'function') throw new Error('dsh-git-log-worktree: the shipped session package exports no pluginRecordOf')
  if (typeof zod?.array !== 'function') throw new Error('dsh-git-log-worktree: zod could not be resolved from the installed release')

  const hooks = {
    recordOf: pluginRecordOf,
    isCreatedRecord: record => record.type === CREATED_RECORD,
    parseCreated: data => {
      const parsed = createdWorktreeSchema.safeParse(data)
      return parsed.success ? { ok: true, value: parsed.data } : { ok: false }
    },
  }

  class ForgeWorktreeBindPanel extends ForgePanelController {
    static inject = ForgePanelController.inject
    static Config = ForgePanelController.Config

    #ctx

    constructor(ctx, config) {
      super(ctx, config)
      this.#ctx = ctx
    }

    async [Service.init]() {
      const registry = this.#ctx.sessionProjections
      // Substitute only this projection's definition as the shipped
      // controller registers it inside super's init; every other
      // registration passes through unchanged, and the wrapper is removed
      // once init settles.
      //
      // The loader does not await the predecessor's disposal while swapping
      // the official panel row for this one, so the first registration can
      // meet the official `forgeWorktree` registration still holding the
      // key ("already registered ... refusing to share"). That release
      // lands within seconds, and the projection registration is the FIRST
      // operation of the shipped init, so retrying the whole init with
      // backoff is clean; anything else gives up loudly.
      let disposed = false
      let timer
      let wake
      this.#ctx.on('dispose', () => {
        disposed = true
        if (timer !== undefined) clearTimeout(timer)
        wake?.()
      })
      for (let attempt = 0; ; attempt++) {
        if (disposed) return
        const bound = registry.register
        const hadOwn = Object.prototype.hasOwnProperty.call(registry, 'register')
        registry.register = function (definition) {
          return bound.call(this, definition.key === PROJECTION_KEY ? relaxedProjectionOf(definition, hooks, zod) : definition)
        }
        let initError
        try {
          await super[Service.init]()
          return
        } catch (error) {
          initError = error
        } finally {
          if (hadOwn) registry.register = bound
          else delete registry.register
        }
        if (disposed) return
        const message = initError instanceof Error ? initError.message : String(initError)
        if (attempt >= 30 || !message.includes('already registered')) throw initError
        await new Promise(resolve => {
          wake = resolve
          timer = setTimeout(() => {
            timer = undefined
            wake = undefined
            resolve()
          }, 2000)
        })
      }
    }

    /**
     * Smart release of a removed worktree. The shipped flow holds every
     * entering message on the restore card while the checked-out worktree
     * directory is gone. A worktree that was cleaned up deliberately —
     * `git worktree remove`, with or without deleting the branch — is an
     * ended piece of work, not an accident to recover from: continue in the
     * project directory instead of holding the message. A removal that left
     * the branch and a stale registration behind (a deleted directory,
     * possibly from outside) keeps the shipped card.
     */
    async missingFor(session, signal) {
      const missing = await super.missingFor(session, signal)
      if (missing === null || signal.aborted) return missing
      const state = this.worktreeState(session)
      if (state?.restoring === true || state?.locked === true) return missing
      let deliberate = missing.branchExists === false
      if (!deliberate) deliberate = await this.#registrationGone(session, signal)
      if (!deliberate) return missing
      try {
        await this.continueInProject(session, signal)
        return null
      } catch (error) {
        signal.throwIfAborted()
        return missing
      }
    }

    /**
     * Whether the Session's created worktree no longer appears in
     * `git worktree list` — the state `git worktree remove` leaves behind.
     * Runs under the Session's sandbox policy like the panel's own Git
     * calls; any failure answers "still registered" so the shipped card
     * shows instead.
     */
    async #registrationGone(session, signal) {
      const state = this.worktreeState(session)
      const created = state?.created
      if (created === null || created === undefined) return false
      const home = this.home
      try {
        const probe = AbortSignal.any([signal, AbortSignal.timeout(10_000)])
        const policy = home.sandboxPolicy.resolve({ session })
        const program = await home.subprocess.resolveExecutable(this.config.gitCommand ?? 'git', undefined, probe)
        const command = [program, '--no-optional-locks', '-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', '-c', 'core.quotePath=false', 'worktree', 'list', '--porcelain']
        const argv = policy.mode === 'danger-full-access'
          ? command
          : (await home.sandbox.confine(command, { ...policy, mode: policy.mode }, probe)).argv
        const child = home.subprocess.spawn({
          argv,
          cwd: created.repositoryRoot,
          env: {
            ...Object.fromEntries([
              'GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',
              'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_CONFIG', 'GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT',
              'GIT_CEILING_DIRECTORIES', 'GIT_PREFIX', 'GIT_SHALLOW_FILE', 'GIT_GRAFT_FILE',
              'GIT_REPLACE_REF_BASE', 'GIT_ATTR_SOURCE',
            ].map(key => [key, undefined])),
            GIT_TERMINAL_PROMPT: '0',
            GIT_OPTIONAL_LOCKS: '0',
            GIT_NO_LAZY_FETCH: '1',
            LC_ALL: 'C',
          },
          signal: probe,
          stdio: { stdin: 'ignore', stdout: { maxBytes: 1 << 21 }, stderr: { maxBytes: 1 << 16 } },
        })
        try {
          const outcome = await child.done
          if (probe.aborted || outcome.exitCode !== 0) return false
          const listed = child.collected.stdout.readFrom(0).text
          const normalize = value => value.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase()
          return !listed.split(/\r?\n/).some(
            line => line.startsWith('worktree ') && normalize(line.slice('worktree '.length).trim()) === normalize(created.path),
          )
        } finally {
          child.terminate()
          await child.waitForExit()
        }
      } catch {
        return false
      }
    }
  }

  await ctx.plugin(ForgeWorktreeBindPanel, config)
}
