# dsh-git-log-worktree — change-request panel upgrades

[![npm version](https://img.shields.io/npm/v/dsh-git-log-worktree?logo=npm)](https://www.npmjs.com/package/dsh-git-log-worktree)
[![GitHub stars](https://img.shields.io/github/stars/heartacker/dsh-git-log-worktree?logo=github)](https://github.com/heartacker/dsh-git-log-worktree/stargazers)
[![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
[![CI](https://github.com/heartacker/dsh-git-log-worktree/actions/workflows/ci.yml/badge.svg)](https://github.com/heartacker/dsh-git-log-worktree/actions/workflows/ci.yml)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-Plugin-6f42c1)](https://github.com/heartacker/dsh-git-log-worktree)

English | [中文](README.zh.md)

Change-request panel upgrades for DeepSeek Harness. The host half (`index.js`)
replaces the shipped `forge-panel` row, swaps the projection at registration
time, and serves the multi-repo route; the client half **no longer ships a
static copy** — it is composed in memory from the official panel build
installed on your machine at every host startup (`client-patch.js`), so it
always matches the release you actually run. Six things the shipped panel
leaves out:

| Feature | What it does |
|---|---|
| **Mid-conversation binding** | A worktree the agent creates with `create_worktree` **during** a conversation now associates with that session (the shipped panel only tracks the pre-first-message checkbox flow) |
| **Directory-following history** | Every creation is remembered; `cd` into any of the session's past worktrees and the panel rebinds to it, falling back to the newest while working elsewhere |
| **File-tree collapse controls** | The changes-tab file tree (side pane and "All files" dropdown) gains collapse-all / expand-all buttons |
| **Smart worktree release** | A worktree cleaned up with `git worktree remove` (with or without the branch) reads as finished work: the next message continues in the project directory instead of waiting on the restore card |
| **Session-panel branch chip** | A compact chip in the session panel's environment row always shows the current branch — the bound worktree's, or the checkout's while working outside worktrees. It also auto-reconnects the panel's live updates when the official "status updates stopped" banner appears |
| **Multi-repo workspaces** | When the session sits on a parent folder of several independent Git repositories, the chip becomes a repo switcher (auto-follow / pin / rescan) and the changes tab follows the selected repo — without changing the agent's real working directory |

Once bound, the panel behaves exactly as the official flow does: the session
row shows the branch chip, the changes tab treats the worktree as the
session's checkout, local changes diff against the creation's **base commit**
(no code host required), and a deleted directory offers in-place restore.

## 🚀 Installation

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
history, file-tree collapse controls, smart worktree release, the session-panel branch
chip, and multi-repo workspace switching.
GitHub: https://github.com/heartacker/dsh-git-log-worktree
Package: dsh-git-log-worktree
Run: dsh plugin --profile web add dsh-git-log-worktree
  or: install_bundle github:heartacker/dsh-git-log-worktree   (direct from GitHub)
  or: dsh plugin install file:<path-to-checkout>              (from a local clone)
```

### Other ways

- **Direct from GitHub**: `install_bundle github:heartacker/dsh-git-log-worktree` (no build step — the sources are the artifact)
- **Local checkout**: `git clone https://github.com/heartacker/dsh-git-log-worktree.git`, then `dsh plugin install file:<path-to-checkout>`

Keep the official **Change requests & worktrees** bundle enabled — this
bundle disables only its `forge-panel` row and replaces it with its own; the
`worktree`, `tool-worktree`, `forge`, `forge-github` and `forge-session` rows
keep loading from the shipped packages.

Refresh the page (F5) after installing or removing, so the new client module
loads with the boot graph.

> [!TIP]
> Open source runs on love — and on caffeine and compute. Every token and every coffee turns into the next commit.

| ⚡ Buy tokens · keep the AI coding | ☕ Buy coffee · keep the author awake |
| :---: | :---: |
| ![WeChat Pay QR — sponsor tokens](docs/sponsor-wechat.png) | ![Alipay QR — buy the author a coffee](docs/sponsor-alipay.png) |
| WeChat Pay | Alipay |

## ✨ Feature overview

One diagram for the whole set:

```mermaid
flowchart TB
    subgraph BIND["🔗 Binding & following · shipped flow only knows the pre-first-message checkbox"]
        direction LR
        A1["Mid-conversation create_worktree"] --> A2["Binds immediately<br/>branch chip · base-commit diff · restore flow"]
        A3["cd into a past worktree"] --> A4["Panel rebinds to it<br/>newest again while working elsewhere"]
    end
    subgraph RELEASE["🧹 Smart release · git worktree remove = finished work"]
        direction LR
        R1["Registration gone / branch deleted"] --> R2["Next message continues<br/>in the project directory"]
        R3["Directory deleted externally"] --> R4["Shipped restore card stays"]
    end
    subgraph PANEL["🪟 Panel upgrades"]
        P1["File tree: collapse-all / expand-all"]
    end
    subgraph CHIP["🏷️ Session-panel chip · always visible"]
        direction LR
        C1["Inside worktree<br/>branch @ base commit"] --- C2["Plain checkout<br/>current branch"] --- C3["Multi-repo parent<br/>repo switcher menu"]
    end
    BIND --> PANEL
    RELEASE --> PANEL
    CHIP --> PANEL
```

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
states have their own cards). Right-click copies the current branch. Its
multi-repo form is the next section.

### 6. Multi-repo workspaces (one parent folder, many repositories)

When the session's working directory is a **parent folder of several
independent Git repositories** (and is not itself inside one), the panel and
the chip switch to a multi-repo form:

- **Auto-follow** (on by default): the changes tab follows the sub-repo the
  session **most recently touched** — repo paths or names appearing in tool
  calls / results are recognized;
- **Chip = switcher menu**: the chip shows `repo · branch ▾`; a left-click
  opens a menu with the repo list (branch, last-activity time), an
  **auto-follow** toggle, a ↻ rescan, and a changes-panel entry; clicking a
  repo switches **and pins** it (auto-follow stays off until re-enabled);
- **Right-click** still copies the current branch;
- Only the panel's target changes — the **agent's real working directory is
  untouched**;
- Discovery rules: two levels deep, skipping `node_modules`, hidden folders
  and the like; branches read straight from `.git/HEAD` (no subprocesses);
  the list is cached for 5 seconds (↻ forces a rescan);
- Once the session `cd`s into a sub-repo, the panel simply follows it.

```mermaid
flowchart LR
    root["Parent folder<br/>cwd outside any Git repository"] --> chip["Chip: repo · branch ▾"]
    chip -->|"left-click"| menu["Menu: repo list<br/>auto-follow · ↻ rescan"]
    menu -->|"click a repo"| pin["Pin that repo<br/>changes tab follows it"]
    menu -->|"enable auto-follow"| auto["Follow the most recently touched repo"]
    pin -->|"re-enable auto-follow"| auto
```

## ⚙️ Configuration

None of its own. The panel's Config (git timeouts, branch limits, …) follows
the official `forge-panel` schema and defaults; adjust it on the
`dsh-git-log-worktree` row of the Plugins page.

## Known limitations

- Mid-conversation bindings carry no base **branch** name (the service
  record holds the base commit only), so the tooltip shows the commit.
- One binding per session at a time: the worktree containing the current
  directory, else the newest creation. Other past worktrees remain ordinary
  Git worktrees.
- Multi-repo detection matches repo paths / names in tool events plus a disk
  scan (two levels deep, 5-second cache): very short repo names can
  occasionally mis-hit — correct it with the menu's **pin / auto-follow**
  toggle.
- Client enhancements are **composed in memory** from the official build on
  your machine at host startup: a module-id anchor mismatch fails loudly,
  while UI anchor mismatches only degrade with warnings — the panel itself
  keeps working. After a DSH upgrade, verify once with
  `node scripts/regenerate-client.mjs` (see the developer guide).

## Developer guide

### Layout

```
dsh-git-log-worktree/
├── index.js           host half: imports shipped packages through the
│                      running Loader, replaces the panel row, composes the
│                      client bundle at runtime, serves /repos, smart release
├── relax.js           the projection rules (pure): mid-conversation binding,
│                      directory following, creation history
├── multi-repo.js      multi-repo discovery and tracking (pure Node, zero
│                      DSH imports)
├── client-patch.js    the client composer (pure): module-id retag +
│                      collapse buttons + branch-chip injection
├── client.js          runtime-composed client entry stub (no derived copy
│                      of the official build ships in the package)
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

### Runtime client composition

The packaged `client.js` is an empty stub — the real client module is
composed **when the host half loads**:

1. `index.js` reads the installed
   `@deepseek-ai/dsh-experimental-client-ui-forge/lib/client.js`;
2. `client-patch.js` (pure) does three things in memory: strips the
   source-map pointer, retags the module id to this package name (must match
   exactly once or it fails loudly), and **splices in** the two UI
   enhancements — the collapse buttons into `ChangedFiles`, and the
   branch-chip component (`scripts/bar-component.mjs`) before
   `WorktreeProgress` with its header-slot registration;
3. the composed bundle is written into the `clientModules` table with a
   content-sha1 rev (intercepting `reconcilePackage` until disposal); the
   browser fetches it via `plugins/??<package>/client.js&rev=<rev>`, with no
   mtime dependency.

A mismatch of the two UI anchors **only degrades**: the host log shows a
`dsh-git-log-worktree:`-prefixed warning, the buttons or chip go missing,
and the panel itself keeps working. A DSH upgrade that reshapes the panel
package costs the enhancements at worst, not the panel; only a module-id
anchor mismatch fails loudly (verify with the script below).

### Testing

```sh
npm test
```

Runs the full suite: syntax checks across host and script files, plus four
unit-test suites — `scripts/test-bar.mjs` (chip render states,
interactions, and the `useSyncExternalStore` reference-stability contract —
a fresh-object selector once looped React and crashed the composer; that
class of bug now fails the tests), `scripts/test-relax.mjs` (projection fold
rules: shipped flow preserved, mid-conversation binding, directory
following, dedup, casing), `scripts/test-client-patch.mjs` (composition and
degradation, module-table interception and restore), and
`scripts/test-multi-repo.mjs` (discovery, event matching, pinning and
auto-follow).

### Verifying after a DSH upgrade

Runtime composition makes upgrades **self-adapting**: the newly installed
official panel build is recomposed at the next host startup — no manual
regeneration of `client.js`. To confirm the anchors still match exactly once
on a new release, run one strict verification with the bundled Electron node
(read-only, writes nothing):

```powershell
$env:DSH_INSTALL_DIR = "<install dir>\resources\app.asar\dsh\node_modules\@deepseek-ai\dsh"
$env:ELECTRON_RUN_AS_NODE = "1"
& "<install dir>\DeepSeek Harness.exe" scripts/regenerate-client.mjs
# verified strict client composition ... applied={"treeButtons":true,"branchChip":true}
```

`--out <path>` writes the composed bundle elsewhere for inspection. Any
anchor mismatch aborts the script loudly instead of writing a broken bundle.
Full upgrade sequence: install the new DSH → run the verification above →
refresh the page.

### Dev notes (hot reload)

> [!WARNING]
> The client enhancement is composed **when the host half loads**, in
> memory — it is not a file artifact. After changing `client-patch.js`,
> `scripts/bar-component.mjs`, `multi-repo.js`, or `index.js`, the row must
> reload to recompose (touch the profile's `cordis.patch.yml`, or reinstall
> and restart the host); refreshing the page alone does not rerun the host
> half.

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

> **License note**: this package does **not** distribute a derived copy of
> the official panel build — the client enhancement is composed in memory on
> each machine from the user's own MIT-licensed installation, and
> `client.js` is an empty stub. Still check the installed
> `@deepseek-ai/dsh-experimental-client-ui-forge` license field of your
> release before publishing.

### Screenshots (market detail page)

Add 1–8 images under `assets/` and a `screenshots.json` next to
`package.json`:

```json
["assets/screenshot-1.png", "assets/screenshot-2.png"]
```

Suggested shots: ① the changes tab wide enough to show the tree pane with
the collapse buttons, ② a session row with the worktree branch chip after a
mid-conversation `create_worktree`, ③ the chip's repo-switcher menu on a
multi-repo parent folder, ④ the missing-worktree restore card. Market cards
want a raster icon (`png/jpg/webp`, square ~96px); SVG is not accepted —
without one the card falls back to your GitHub avatar.

### Rollback

```powershell
dsh plugin remove dsh-git-log-worktree
```

The official `forge-panel` row comes back and every session refolds under
the shipped rules.

## Version

See [CHANGELOG.md](CHANGELOG.md).

---

## Version compatibility

This plugin tracks DSH release lines closely, by design:

- **`engines.dsh` is the hard gate.** The host half subclasses the shipped
  panel controller and resolves shipped packages through the running Loader,
  so an API break must fail loudly at activation — a refusal — instead of
  half-loading. The range covers only verified releases
  (`>=0.3.0-rc.1 <0.4.0-0`); widening it to bridge an API break is not
  compatibility, it is a crash waiting to happen.
- **The client half is version-tolerant.** `composeClientBundle` composes
  from whatever official build is installed and keys its splices to known
  build shapes, tried newest-first (0.3.0 session panel, 0.2.x session
  header). An unknown shape degrades that enhancement with a warning while
  the panel itself keeps working.
- **Every upgrade is verified before it ships**: `npm test`, plus
  `scripts/regenerate-client.mjs`, which runs the composer in strict mode
  against the installed release's own `client.js` and fails on any anchor
  that no longer matches exactly once.

After a DSH upgrade, re-run those two. A green strict pass means the plugin
follows the new release as-is; a failure names the anchor whose official
shape changed — the exact splice to migrate.
