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
  const dir = join(scope, name)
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
      for (let attempt = 0; ; attempt++) {
        const bound = registry.register
        const hadOwn = Object.prototype.hasOwnProperty.call(registry, 'register')
        registry.register = function (definition) {
          return bound.call(this, definition.key === PROJECTION_KEY ? relaxedProjectionOf(definition, hooks, zod) : definition)
        }
        try {
          await super[Service.init]()
          return
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          if (attempt >= 30 || !message.includes('already registered')) throw error
          await new Promise(resolve => setTimeout(resolve, 2000))
        } finally {
          if (hadOwn) registry.register = bound
          else delete registry.register
        }
      }
    }
  }

  await ctx.plugin(ForgeWorktreeBindPanel, config)
}
