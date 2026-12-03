# dsh-git-log-worktree

[![npm version](https://img.shields.io/npm/v/dsh-git-log-worktree?logo=npm)](https://www.npmjs.com/package/dsh-git-log-worktree)
[![GitHub stars](https://img.shields.io/github/stars/heartacker/dsh-git-log-worktree?logo=github)](https://github.com/heartacker/dsh-git-log-worktree/stargazers)
[![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
[![CI](https://github.com/heartacker/dsh-git-log-worktree/actions/workflows/ci.yml/badge.svg)](https://github.com/heartacker/dsh-git-log-worktree/actions/workflows/ci.yml)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-Plugin-6f42c1)](https://github.com/heartacker/dsh-git-log-worktree)

English | [中文](README.zh.md)

> [!TIP]
> Open source runs on love — and on caffeine and compute. Every token and every coffee turns into the next commit.

| ⚡ Buy tokens · keep the AI coding | ☕ Buy coffee · keep the author awake |
| :---: | :---: |
| ![WeChat Pay QR — sponsor tokens](docs/sponsor-wechat.png) | ![Alipay QR — buy the author a coffee](docs/sponsor-alipay.png) |
| WeChat Pay | Alipay |

Change-request panel upgrades for DeepSeek Harness. The shipped panel tracks
only worktrees requested through the "New worktree" checkbox before a
session's first message; this bundle adds what it leaves out:

| Feature | What it does |
|---|---|
| **Mid-conversation binding** | A worktree the agent creates with `create_worktree` **during** a conversation now associates with that session |
| **Directory-following history** | Every creation is remembered; `cd` into any of the session's past worktrees and the panel rebinds to it, falling back to the newest while working elsewhere |
| **File-tree collapse controls** | The changes-tab file tree (side pane and "All files" dropdown) gains collapse-all / expand-all buttons |
| **Smart worktree release** | A worktree cleaned up with `git worktree remove` (with or without the branch) reads as finished work: the next message continues in the project directory instead of waiting on the restore card |
| **Session-header branch chip** | A compact chip in the session header always shows the current branch — the bound worktree's, or the checkout's while working outside worktrees |

Once bound, the panel behaves exactly as the official flow does: the session
row shows the branch chip, the changes tab treats the worktree as the
session's checkout, local changes diff against the creation's **base commit**
(no code host required), and a deleted directory offers in-place restore.

```mermaid
flowchart LR
    agent["Agent<br/>create_worktree"] --> svc["Worktree service<br/>branch + checkout + record"]
    svc -->|"plugin:worktree/created"| proj["forgeWorktree projection<br/>relaxed by this bundle"]
    proj -->|"binds created + history"| panel["Change-request panel"]
    panel --> chip["Branch chip<br/>on the session row"]
    panel --> local["Local changes<br/>vs base commit"]
    panel --> restore["Restore card<br/>when the directory is gone"]
    style proj fill:#e8f2ff,stroke:#5b9bd5,stroke-width:2px
```

## Installation

### CLI one-liner

```bash
dsh plugin --profile web add dsh-git-log-worktree
```

### Copy-to-AI install

> [!TIP]
> **One-shot install**: copy the block below and hand it to your DSH AI assistant 👇

```text
Install the dsh-git-log-worktree plugin for my DeepSeek Harness:
change-request panel upgrades — mid-conversation worktree binding, directory-following
history, file-tree collapse controls, smart worktree release, and the session-header branch chip.
GitHub: https://github.com/heartacker/dsh-git-log-worktree
Package: dsh-git-log-worktree
Run: dsh plugin --profile web add dsh-git-log-worktree
  or: dsh plugin install file:<path-to-checkout>    (from a local clone)
```

### From a local checkout

```powershell
dsh plugin install file:C:/path/to/dsh-git-log-worktree
```

Keep the official **Change requests & worktrees** bundle enabled — this
bundle disables only its `forge-panel` row and replaces it with its own; the
`worktree`, `tool-worktree`, `forge`, `forge-github` and `forge-session` rows
keep loading from the shipped packages.

Refresh the page (F5) after installing or removing, so the new client module
loads with the boot graph.

## Usage

### 1. Create a worktree mid-conversation

In any session inside a Git repository:

> isolate this change: create_worktree, name it dsh/feat/xxx

The panel binds immediately: branch chip on the session row, local changes
based on the base commit, restore flow armed. Follow the
`dsh/<type>/<short-description>` naming rule (feat / fix / chore / docs /
refactor) — consider adding it to `~/.dsh/AGENTS.md` as a global rule.

```mermaid
sequenceDiagram
    autonumber
    participant S as Session
    participant W as Worktree service
    participant P as Projection
    participant U as Panel
    rect rgb(240, 240, 240)
        Note over S,U: Shipped flow — checkbox before the first message
        S->>W: request worktree, from = main
        W->>P: created record, before the first step
        P->>U: binds, base branch known
    end
    rect rgb(232, 245, 233)
        Note over S,U: This bundle — mid-conversation tool call
        S->>W: create_worktree
        W->>P: created record, after the first step
        P--xU: shipped rules ignore it
        P->>U: relaxed rules bind the newest, record history
    end
```

### 2. Switch between past worktrees

- **List them**: `git worktree list`, or look in the repo's
  `.agents/worktrees/` directory.
- **Go back to one**: have the agent run
  `working_directory cd <that worktree's path>` — the panel rebinds to it and
  shows its branch and local changes.
- While the session works outside its created worktrees, the newest creation
  stays bound.

```mermaid
flowchart LR
    a["create worktree A"] --> b["create worktree B<br/>binding = B, the newest"]
    b -->|"cd into A"| c["binding = A<br/>the panel follows the directory"]
    c -->|"cd out of A"| b
```

### 3. File tree and collapse buttons

- At a changes-tab width of **760px or more**, the left file tree appears
  (200–600px, drag its separator); below that the "All files" dropdown takes
  over. The toolbar's tree icon cycles left → right → hidden.
- The buttons below the tree's search box collapse / expand all
  **directories**; the toolbar's ⌃⌄ button collapses / expands the **diff
  file sections** (it folds into the More menu on narrow toolbars).

```mermaid
flowchart TD
    w{"Changes-tab width"}
    w -->|"760px or more"| t["Left file tree, 200-600px<br/>drag the separator to resize<br/>collapse-all / expand-all under the search box"]
    w -->|"narrower"| m["All-files dropdown<br/>the same collapse buttons"]
    t --> d["Diff view"]
    m --> d
    d --> n["Toolbar chevrons button<br/>collapses the diff file sections"]
```

### 4. Smart release of a cleaned-up worktree

When the agent finishes in a worktree and removes it with
`git worktree remove` (optionally deleting the branch too), that is finished
work, not an accident: the next message continues in the project directory
instead of waiting on the restore card. A directory that vanished while its
git registration and branch remain — an external or accidental deletion —
still gets the shipped card with **Restore** and **Continue in project**.

### 5. Branch chip in the session header

A compact chip in the session header row (beside the schedule, subagent, and
width entries) is always visible. Inside the session's bound worktree it
shows the branch and the base commit; anywhere else in a Git checkout it
shows the checkout's branch (a `· worktree` marker in a linked worktree, the
locale's "Not on a branch" when detached); outside any Git repository it
shows the locale's "This directory is not a Git repository" hint. Hover
shows the full path; it hides while a creation or restoration runs (those
states have their own cards).

## Configuration

None of its own. The panel's Config (git timeouts, branch limits, …) follows
the official `forge-panel` schema and defaults; adjust it on the
`dsh-git-log-worktree` row of the Plugins page.

## Known limitations

- Mid-conversation bindings carry no base **branch** name (the service
  record holds the base commit only), so the tooltip shows the commit.
- One binding per session at a time: the worktree containing the current
  directory, else the newest creation. Other past worktrees remain ordinary
  Git worktrees.
- `client.js` is a patched copy of the installed release's official panel
  build (retagged module id plus the collapse buttons). A DSH upgrade that
  reshapes the panel package fails this bundle loudly — regenerate
  `client.js` (below) or remove the bundle.

## Developer guide

### Layout

```
dsh-git-log-worktree/
├── index.js           host half: imports shipped packages through the
│                      running Loader, replaces the panel row, substitutes
│                      the projection at registration time
├── relax.js           the projection rules (pure): mid-conversation binding,
│                      directory following, creation history
├── client.js          patched copy of the official panel client build
├── cordis.patch.yml   row patch: disable forge-panel, insert dsh-git-log-worktree
├── locale/            plugin-page title and description (zh / en)
├── docs/DETAIL*.md    plugin detail pages
└── icon.svg           plugin icon
```

The host half must not import `@deepseek-ai/*` statically (profile-installed
packages resolve from their own directory and fail); it resolves them with
the running Loader's `internal.import` anchored at the installation, which
also yields the same module instances (same `Service.init` symbol) the
runtime uses.

### How the projection substitution works

During service init the panel registers its `forgeWorktree` projection; this
bundle swaps the definition at registration time (`relax.js`):

- `stateVersion` is two above the shipped one (the +1 form was published
  once without the history field), so installing refolds existing sessions
  and removing refolds them back to shipped semantics;
- the state schema is extended with a `history` field (the shipped schema is
  `.strict()`, so the extension is explicit);
- the fold keeps the pre-first-message checkbox flow on shipped rules;
  `plugin:worktree/created` records after the first step bind too, and every
  working-directory change re-picks the binding: the creation containing the
  current directory, else the newest.

The row activation also tolerates the loader's swap race: the predecessor's
projection registration can still be releasing while the new row activates,
so init retries with backoff (the projection registration is the first
operation of the shipped init, which makes a whole-init retry clean).

### Testing

Run the full test suite (syntax checks across host and script files, `scripts/test-bar.mjs`, and `scripts/test-relax.mjs`):

```sh
npm test
```

### Regenerating client.js after a DSH upgrade

One command reproduces the whole derived bundle from the installed official
build — module-id retag, source-map strip, tree-collapse buttons, and the
session-header branch chip:

```sh
node scripts/regenerate-client.mjs     # overwrites client.js
npm test                               # syntax checks + test-bar.mjs + test-relax.mjs
node --check client.js                 # or your preferred syntax check
dsh plugin remove dsh-git-log-worktree
dsh plugin install file:<this directory>
```

`--out <path>` writes elsewhere for a dry run. Every anchor must match
exactly once; an upstream reshape aborts the script loudly instead of
writing a broken bundle. The chip component lives as readable source in
`scripts/bar-component.mjs`, and `scripts/test-bar.mjs` pins its
`useSyncExternalStore` reference-stability contract (a fresh-object selector
once looped React and crashed the composer — that class of bug now fails
the tests).

Reading the official build out of the packaged Desktop layout needs the
ASAR-aware node: set `DSH_INSTALL_DIR` to the installed
`.../@deepseek-ai/dsh` package directory and run the script with the bundled
Electron node in `ELECTRON_RUN_AS_NODE` mode.

### Publishing

1. Fill `repository` and `author` in `package.json`.
2. Bump `version`, commit.
3. `npm publish` — then verify `dist-tags.latest` and the tarball on
   `registry.npmjs.org` before submitting anywhere (fresh names can sit
   behind a `0.0.0-stage` placeholder).
4. Submit to the [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
   list: one PR adding `data/plugins/<owner>__dsh-git-log-worktree.yml` (category
   `git`). After merge, the catalog's npm package and CDN index update
   automatically.

> **License note**: `client.js` is a derived copy of the official panel
> build. The DSH packages ship MIT; check the installed
> `@deepseek-ai/dsh-experimental-client-ui-forge` license field of your
> release before redistributing.

### Screenshots (market detail page)

Add 1–8 images under `assets/` and a `screenshots.json` next to
`package.json`:

```json
["assets/screenshot-1.png", "assets/screenshot-2.png"]
```

Suggested shots: ① the changes tab wide enough to show the tree pane with
the collapse buttons, ② a session row with the worktree branch chip after a
mid-conversation `create_worktree`, ③ the missing-worktree restore card.
Market cards want a raster icon (`png/jpg/webp`, square ~96px); SVG is not
accepted — without one the card falls back to your GitHub avatar.

### Rollback

```powershell
dsh plugin remove dsh-git-log-worktree
```

The official `forge-panel` row comes back and every session refolds under
the shipped rules.

---

Compatibility: DSH 0.2.2-rc.5 (panel package
`@deepseek-ai/dsh-experimental-client-ui-forge` of the same release).
