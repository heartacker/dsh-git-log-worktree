# dsh-git-log-worktree

English | [中文](README.zh.md)

Change-request panel upgrades for DeepSeek Harness. The shipped panel tracks
only worktrees requested through the "New worktree" checkbox before a
session's first message; this bundle adds what it leaves out:

| Feature | What it does |
|---|---|
| **Mid-conversation binding** | A worktree the agent creates with `create_worktree` **during** a conversation now associates with that session |
| **Directory-following history** | Every creation is remembered; `cd` into any of the session's past worktrees and the panel rebinds to it, falling back to the newest while working elsewhere |
| **File-tree collapse controls** | The changes-tab file tree (side pane and "All files" dropdown) gains collapse-all / expand-all buttons |

Once bound, the panel behaves exactly as the official flow does: the session
row shows the branch chip, the changes tab treats the worktree as the
session's checkout, local changes diff against the creation's **base commit**
(no code host required), and a deleted directory offers in-place restore.

## Install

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

### From a plugin market

Once listed: search `dsh-git-log-worktree` in **Plugins → Discover**, or:

```powershell
dsh plugin install dsh-git-log-worktree
```

## Usage

### 1. Create a worktree mid-conversation

In any session inside a Git repository:

> isolate this change: create_worktree, name it dsh/feat/xxx

The panel binds immediately: branch chip on the session row, local changes
based on the base commit, restore flow armed. Follow the
`dsh/<type>/<short-description>` naming rule (feat / fix / chore / docs /
refactor) — consider adding it to `~/.dsh/AGENTS.md` as a global rule.

### 2. Switch between past worktrees

- **List them**: `git worktree list`, or look in the repo's
  `.agents/worktrees/` directory.
- **Go back to one**: have the agent run
  `working_directory cd <that worktree's path>` — the panel rebinds to it and
  shows its branch and local changes.
- While the session works outside its created worktrees, the newest creation
  stays bound.

### 3. File tree and collapse buttons

- At a changes-tab width of **760px or more**, the left file tree appears
  (200–600px, drag its separator); below that the "All files" dropdown takes
  over. The toolbar's tree icon cycles left → right → hidden.
- The buttons below the tree's search box collapse / expand all
  **directories**; the toolbar's ⌃⌄ button collapses / expands the **diff
  file sections** (it folds into the More menu on narrow toolbars).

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

### Regenerating client.js after a DSH upgrade

Copy the official build
`<install scope>/dsh-experimental-client-ui-forge/lib/client.js`, retag the
opening `window.__ModuleLoader__.load({id: ...})` to `dsh-git-log-worktree`, drop the
`sourceMappingURL` comment, and re-apply the collapse-buttons patch (see the
anchors in the repository history or `ChangedFiles.tsx`: a module-scope
`forgeTreeDirectories` helper plus a button row between the search box and
the rows list). The patch script fails loudly on anchor mismatch rather than
writing a broken file.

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
