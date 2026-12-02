# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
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
