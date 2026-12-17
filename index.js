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

import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { composeClientBundle } from './client-patch.js'
import { MultiRepoTracker } from './multi-repo.js'
import { normalizePath, relaxedProjectionOf } from './relax.js'

export const inject = ['loader']

const PROJECTION_KEY = 'forgeWorktree'
const PLUGIN_ID = 'dsh-git-log-worktree'
const PACKAGE_ROOT = dirname(fileURLToPath(import.meta.url))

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
    /* DSH NEXT 桌面(dsh-desktop-next ≥ 2.0 / @deepseek-ai/dsh 0.3.0)把包作用域
       直接放在 app.asar/node_modules;旧桌面版则在中间多一层 dsh 目录。 */
    candidates.push(join(process.resourcesPath, 'app.asar', 'node_modules', '@deepseek-ai'))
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

/**
 * Mount the runtime-composed client bundle into `ctx.clientModules` so this
 * package never ships a static 745KB copy of the official forge-panel bundle.
 * Reads the installed release's `lib/client.js` from `scope`, patches it in
 * memory with `composeClientBundle`, and intercepts `reconcilePackage` for
 * `dsh-git-log-worktree` until disposal.
 */
export function mountRuntimeClientBundle(ctx, scope) {
  const officialClientPath = join(scope, 'dsh-experimental-client-ui-forge', 'lib', 'client.js')
  const barPath = join(PACKAGE_ROOT, 'scripts', 'bar-component.mjs')
  const officialSource = readFileSync(officialClientPath, 'utf8')
  const barSource = readFileSync(barPath, 'utf8')
  const { code, warnings } = composeClientBundle(officialSource, barSource)
  for (const warning of warnings) {
    ctx.logger?.warn?.(`dsh-git-log-worktree: ${warning}`)
  }
  const bundle = Buffer.from(code, 'utf8')
  const rev = createHash('sha1').update(bundle).digest('hex').slice(0, 12)

  const patchRecord = (record) => {
    if (record === undefined) return false
    if (record.bundle === bundle && record.entry?.rev === rev) return false
    record.bundle = bundle
    record.entry = {
      ...record.entry,
      rev,
      url: `plugins/??${PLUGIN_ID}/client.js&rev=${rev}`,
    }
    return true
  }

  // Patch the client-module table: install the reconcilePackage interceptor
  // once, then patch this package's record whenever it exists. Idempotent —
  // safe to call from the inject callback, from the interceptor, and from
  // the staggered self-heal schedule below.
  let wrappedCm = undefined
  let cmRef = undefined
  let injectionActivated = false
  let reRegistered = false
  const ensure = (loud = false) => {
    const cm = cmRef
    if (cm === undefined) {
      if (loud) {
        ctx.logger?.warn?.('dsh-git-log-worktree: the clientModules injection never activated; the web client keeps the shipped stub entry')
      }
      return
    }
    if (cm.table === undefined || typeof cm.reconcilePackage !== 'function') {
      if (loud) {
        ctx.logger?.warn?.('dsh-git-log-worktree: clientModules exposes no reconcilePackage table; the web client keeps the shipped stub entry')
      }
      return
    }
    if (wrappedCm !== cm) {
      wrappedCm = cm
      const original = cm.reconcilePackage
      const hadOwn = Object.prototype.hasOwnProperty.call(cm, 'reconcilePackage')
      cm.reconcilePackage = function (packageName) {
        if (packageName !== PLUGIN_ID) return original.call(this, packageName)
        const prevRev = this.table.get(PLUGIN_ID)?.entry?.rev
        const changed = original.call(this, packageName)
        const record = this.table.get(PLUGIN_ID)
        if (record === undefined) return changed
        // The original reconciled the table with the stub entry, and its
        // caller may or may not recompose afterwards; recompose and republish
        // here so every graph reader and connected page sees the composed
        // bundle, not the stub.
        if (patchRecord(record)) {
          this.composed = this.compose()
          this.notifyGraphChanged()
        }
        return prevRev !== rev
      }
      ctx.on('dispose', () => {
        if (hadOwn) cm.reconcilePackage = original
        else delete cm.reconcilePackage
      })
    }
    const record = cm.table.get(PLUGIN_ID)
    if (record !== undefined && patchRecord(record)) {
      cm.composed = cm.compose()
      cm.notifyGraphChanged()
    }
  }

  const activate = (cmCtx) => {
    injectionActivated = true
    cmRef = cmCtx?.clientModules
    ensure()
  }

  ctx.inject(['clientModules'], activate)
  // Cold-boot self-healing: the callback above runs before this package's
  // entry is reconciled into the table — and on a cold start it has been
  // observed to leave the stub entry in place entirely (the page then loads
  // the no-op stub and neither the panel nor the chip appears). Re-check on
  // a staggered schedule, re-registering the injection when it never
  // activated. Timers must never read `ctx.clientModules` themselves: the
  // service is not in this context's inject list, cordis rejects that
  // access, and an uncaught timer error takes down the whole host — so
  // every step below runs against the captured reference and is guarded.
  for (const [delay, loud] of [[3_000, false], [8_000, false], [20_000, false], [60_000, true]]) {
    const timer = setTimeout(() => {
      try {
        if (!injectionActivated && !reRegistered) {
          reRegistered = true
          ctx.inject(['clientModules'], activate)
        }
        ensure(loud)
      } catch (error) {
        ctx.logger?.warn?.(`dsh-git-log-worktree: client mount self-check failed: ${error instanceof Error ? error.message : String(error)}`)
      }
    }, delay)
    timer.unref?.()
    ctx.on('dispose', () => clearTimeout(timer))
  }
}

export async function apply(ctx, config) {
  const scope = shippedScope()
  mountRuntimeClientBundle(ctx, scope)
  const [panelModule, worktreeModule, sessionModule, cordisModule, zodModule] = await Promise.all([
    importShipped(ctx.loader, scope, '@deepseek-ai/dsh-experimental-client-ui-forge'),
    importShipped(ctx.loader, scope, '@deepseek-ai/dsh-experimental-worktree'),
    importShipped(ctx.loader, scope, '@deepseek-ai/dsh-session-store'),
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
  if (typeof pluginRecordOf !== 'function') throw new Error('dsh-git-log-worktree: the shipped session-store package exports no pluginRecordOf')
  if (typeof zod?.array !== 'function') throw new Error('dsh-git-log-worktree: zod could not be resolved from the installed release')

  const hooks = {
    recordOf: pluginRecordOf,
    isCreatedRecord: record => record.type === CREATED_RECORD,
    parseCreated: data => {
      const parsed = createdWorktreeSchema.safeParse(data)
      return parsed.success ? { ok: true, value: parsed.data } : { ok: false }
    },
  }

  const multiRepo = new MultiRepoTracker({ maxDepth: 2 })
  let activePanelController = null

  function readJsonBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = []
      let size = 0
      req.on('data', (chunk) => {
        size += chunk.length
        if (size > 65536) { reject(new Error('payload too large')); req.destroy(); return }
        chunks.push(chunk)
      })
      req.on('end', () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')) }
        catch (err) { reject(err) }
      })
      req.on('error', reject)
    })
  }

  ctx.inject(['webServer', 'connection'], (wsCtx) => {
    wsCtx.effect(() => wsCtx.webServer.register({
      kind: 'exact',
      path: '/dsh-git-log-worktree/repos',
      handler: async (req, res) => {
        const rejection = wsCtx.connection.requestRejection(req)
        if (rejection !== undefined) { res.statusCode = rejection; res.end(); return }
        const sendJson = (status, payload) => {
          res.statusCode = status
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.setHeader('cache-control', 'no-store')
          res.end(JSON.stringify(payload))
        }
        const realCwdOf = (sessionId) => {
          try { return activePanelController?.realCwdOf(sessionId) ?? '' }
          catch { return '' }
        }
        if (req.method === 'GET') {
          const query = new URL(req.url ?? '/', 'http://localhost').searchParams
          const sessionId = query.get('sessionId') ?? ''
          if (sessionId === '') { sendJson(400, { error: 'missing sessionId' }); return }
          const forceScan = query.get('refresh') === '1'
          sendJson(200, multiRepo.getState(sessionId, realCwdOf(sessionId), { forceScan }))
          return
        }
        if (req.method === 'POST') {
          let body
          try { body = await readJsonBody(req) }
          catch { sendJson(400, { error: 'invalid JSON body' }); return }
          const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
          if (sessionId === '') { sendJson(400, { error: 'missing sessionId' }); return }
          const realCwd = realCwdOf(sessionId)
          let state
          if (body.action === 'select' && typeof body.repo === 'string') {
            state = multiRepo.selectRepo(sessionId, realCwd, body.repo)
          } else if (body.action === 'auto-follow') {
            state = multiRepo.setAutoFollow(sessionId, realCwd, body.enabled === true)
          } else {
            sendJson(400, { error: 'unsupported action' })
            return
          }
          if (state.activeRepo !== null) {
            activePanelController?.switchPanelDirectory(sessionId, state.activeRepo)
          }
          sendJson(200, state)
          return
        }
        res.statusCode = 405
        res.end()
      },
    }), 'dsh-git-log-worktree: /dsh-git-log-worktree/repos')
  })

  class ForgeWorktreeBindPanel extends ForgePanelController {
    static inject = ForgePanelController.inject
    static Config = ForgePanelController.Config

    #ctx
    #realWorkingDirectory

    constructor(ctx, config) {
      super(ctx, config)
      this.#ctx = ctx
      this.#realWorkingDirectory = ctx.workingDirectory
      const realHome = this.home
      const realWd = this.#realWorkingDirectory
      const virtualWd = new Proxy(realWd, {
        get(target, prop, receiver) {
          if (prop === 'get') {
            return (session) => multiRepo.resolveDirectory(session, target.get(session))
          }
          const value = Reflect.get(target, prop, receiver)
          return typeof value === 'function' ? value.bind(target) : value
        },
      })
      this.home = new Proxy(realHome, {
        get(target, prop, receiver) {
          if (prop === 'workingDirectory') return virtualWd
          const value = Reflect.get(target, prop, receiver)
          return typeof value === 'function' ? value.bind(target) : value
        },
      })
      activePanelController = this
      ctx.on('dispose', () => {
        if (activePanelController === this) activePanelController = null
      })
    }

    realCwdOf(session) {
      return this.#realWorkingDirectory.get(session)
    }

    switchPanelDirectory(session, targetDir) {
      const panel = this.panels?.get(session)
      if (panel === undefined || typeof targetDir !== 'string' || targetDir === '') return
      if (panel.current?.directory === targetDir) return
      panel.publish({
        ...panel.current,
        directory: targetDir,
        checkout: { state: 'pending' },
        local: null,
      })
      panel.reinspect()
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
          const multiRepoEvents = this.#ctx.on('session/event', (session, event) => {
            const realCwd = this.realCwdOf(session)
            if (event?.type === 'working-directory/change') {
              const resolved = multiRepo.resolveDirectory(session, event.data?.cwd ?? realCwd)
              if (resolved !== event.data?.cwd) this.switchPanelDirectory(session, resolved)
              return
            }
            const update = multiRepo.observeEvent(session, realCwd, event)
            if (update.changed && update.activeRepo !== null) {
              this.switchPanelDirectory(session, update.activeRepo)
            }
          })
          this.#ctx.effect(() => multiRepoEvents, 'dsh-git-log-worktree: multi-repo event listener')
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
          const target = normalizePath(created.path)
          return !listed.split(/\r?\n/).some(
            line => line.startsWith('worktree ') && normalizePath(line.slice('worktree '.length).trim()) === target,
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
