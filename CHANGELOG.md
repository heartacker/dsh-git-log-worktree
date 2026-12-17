# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.1] - 2026-12-17

### Fixed
- Locate the shipped `@deepseek-ai` package scope under the DSH NEXT desktop layout (`app.asar/node_modules`, no intermediate `dsh` directory); the desktop host no longer sets `DSH_INSTALL_DIR`, so the resources fallback now tries the NEXT layout first and keeps the legacy one. This unblocks plugin activation on DSH NEXT (`dsh-desktop-next` ≥ 2.0 / `@deepseek-ai/dsh` 0.3.0-rc.3).

## [0.3.0] - 2026-12-13

### Changed
- DSH 0.3.0 migration; `engines.dsh` is now `>=0.3.0-rc.1 <0.4.0-0`. `pluginRecordOf` moved from `@deepseek-ai/dsh-session` to `@deepseek-ai/dsh-session-store` and is imported from there (`index.js`).
- The branch chip follows the official panel's move: DSH 0.3.0 replaces the session-header utilities slot with the session panel, so the chip registers into `conversation.session.panel.environment.row` (order 10, beside `forge.checkout`) and no longer toggles the retired sidebar-right changes tab — click keeps the multi-repo menu, right-click keeps branch copy (`client-patch.js`).
- `dsh.client.inject` follows the official 0.3.0 forge panel's 11-module list (adds `dsh-api-remote-access`, `dsh-client-ui-responsive`, `dsh-client-ui-session-panel`).

### Added
- Per-build anchor generations in `composeClientBundle`: the tree-rows anchor and the chip's slot are tried newest-first against known official build shapes (0.3.0 session panel, 0.2.x session header); an unknown shape degrades that enhancement with a warning instead of splicing into a missing slot (`client-patch.js`, `scripts/test-client-patch.mjs`).
- Auto-reconnect for the panel's live updates: the official panel shows the persistent "status updates stopped" banner whenever its stream to the host ends (host restart, plugin reload, Remote error) and only recovers on a manual retry. The branch chip now watches the panel store and reconnects automatically with capped exponential backoff (2s→30s, five attempts, counter resets on recovery); on 0.2.x builds without a reconnect face it stays a no-op (`scripts/bar-component.mjs`, `client-patch.js`).

### Fixed
- Host crash after a failed activation: the cold-boot self-heal timers read `ctx.clientModules` while the service was not in the context's inject list — cordis rejects that access, and the uncaught timer error took down the whole host. Timers now run entirely against a reference captured inside the injection callback, re-register the injection at most once, and wrap every step in a guarded try/catch (`index.js`).

## [0.2.0] - 2026-12-05

### Added
- Multi-repo workspace support (`multi-repo.js`): when a session's working directory is a parent folder of several independent Git repositories, the session-header chip becomes a repo switcher — auto-follow the most recently touched repo, manual pinning, rescan — and the changes tab follows the active sub-repo while the agent's real working directory stays untouched.
- Auth-guarded host route `GET/POST /dsh-git-log-worktree/repos` powering the chip's repo menu (read-only, 64 KiB body cap).
- Runtime client-bundle composition (`client-patch.js` + `mountRuntimeClientBundle` in `index.js`): the derived panel bundle is composed in memory from the installed official build at every host startup, so the package no longer ships a static 745 KiB copy and DSH upgrades adapt automatically; optional UI anchors degrade with warnings instead of failing the panel.

### Changed
- `client.js` is now a runtime-composed entry stub instead of a patched copy of the official panel build; `scripts/regenerate-client.mjs` is a read-only strict verification / dry-run tool (`--out` to inspect the composed output) and is no longer needed to ship or upgrade.
- README, DETAIL docs, and locale metadata document the multi-repo feature and the runtime composition architecture (six upgrades).

### Fixed
- Cold-boot client mount failure: on a fresh host start the `clientModules` injection could leave the shipped stub entry in the boot graph, so the page loaded the no-op stub and neither the panel nor the branch chip appeared. The mount is now idempotent and self-healing — the `reconcilePackage` interceptor recomposes and republishes right after patching, and a staggered schedule (3/8/20/60s) re-checks the table, re-registering the injection when it never activated and warning loudly if `clientModules` stays unavailable, so the composed bundle lands within seconds of boot without a manual refresh (`index.js`).
- Normalize Windows path separators and trailing slashes in `withinPath()` (`relax.js`).
- Preserve `history` updates even when `shipped()` returns state unchanged (`relax.js`).
- Fix fallback package resolution relative to `node_modules` and clean up retry timers/monkey-patch on dispose (`index.js`).
- Pass `-c core.quotePath=false` to `git worktree list --porcelain` for non-ASCII Windows paths (`index.js`).
- Pass React JSX `key` as the 3rd argument, guard `checkout.checkout`, and unify `data-testid="dgw-branch-chip"` (`scripts/bar-component.mjs`).
- Align README, DETAIL docs, and locale metadata with all five features and the session-header branch chip.

## [0.1.0] - 2026-12-02

### Added
- Mid-conversation worktree binding (`relax.js`).
- Directory-following worktree history (`relax.js`).
- File-tree collapse/expand controls in the Change Request panel.
- Smart worktree release when Git registration disappears (`index.js`).
- Session-header branch chip (`scripts/bar-component.mjs` & `client.js`) with regression test suite (`scripts/test-bar.mjs`).
