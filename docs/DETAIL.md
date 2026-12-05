# dsh-git-log-worktree — change-request panel upgrades

This bundle replaces the `forge-panel` row of the "Change requests &
worktrees" bundle; every other row still loads from the shipped packages.
Six upgrades:

## 1. Mid-conversation worktree binding

The panel's `forgeWorktree` projection normally ignores `created` records
after the first turn; this bundle wraps the projection so worktrees created
by the `create_worktree` tool **during** a conversation associate with the
session too. While the session's directory is inside a created checkout:
the session row shows the branch chip, local changes diff against the
creation's base commit, and a deleted directory offers in-place restore.

## 2. Past worktrees and directory following

Every creation is recorded in the projection's `history` field. When the
session `cd`s into any of its created worktrees, the binding switches to
that one; while it works elsewhere, the newest creation stays bound. List
all of them with `git worktree list` or the repo's `.agents/worktrees/`
directory.

## 3. File-tree collapse controls

The file tree (side pane and "All files" dropdown) gains collapse-all /
expand-all buttons below its search box, acting on the directory tree. The
toolbar's ⌃⌄ button keeps collapsing the diff file sections.

## 4. Smart release of a cleaned-up worktree

When the worktree the session works in is gone but was cleaned up
deliberately — its git registration removed (`git worktree remove`) or its
branch deleted — the next message continues in the project directory instead
of waiting on the restore card. A removal that left the registration and
branch behind (an external or accidental deletion) keeps the shipped card.

## 5. Branch chip in the session header

A compact chip in the session header row (beside the schedule, subagent, and
width entries) always shows the current branch: the bound worktree's branch
and base commit while inside it, else the checkout's branch (a `· worktree`
marker in a linked worktree, or "Not on a branch" when detached); outside
any Git repository it shows a muted "not a Git repository" hint. It hides
during creations and restorations; hover shows the full path. Right-click
copies the current branch.

## 6. Multi-repo workspaces

When the session's working directory is a parent folder of several
independent Git repositories (and not itself inside one), the chip becomes a
repo switcher: auto-follow the most recently touched repo (toggleable),
click to pin, ↻ to rescan; the changes tab follows the selected repo while
the agent's real working directory stays untouched. Discovery scans two
levels deep, skips `node_modules` and hidden folders, and reads branches
straight from `.git/HEAD` without spawning processes.

## Requirements

- Keep the official "Change requests & worktrees" bundle enabled: only its
  `forge-panel` row is replaced.
- The official file tree itself needs a changes-tab width of 760px or more;
  narrower tabs fall back to the dropdown, where the collapse buttons work
  the same way.

## Limitations

- Mid-conversation bindings carry no base branch name (the service record
  holds the base commit only), so the tooltip shows the commit.
- One binding per session at a time (the worktree containing the current
  directory, else the newest); other past worktrees remain ordinary Git
  worktrees.
- Client enhancements are composed in memory from the official build
  installed on your machine at host startup (no static copy ships in the
  package): a module-id anchor mismatch fails the load loudly, while UI
  anchor mismatches only degrade with warnings and the panel keeps working;
  verify after a DSH upgrade with `node scripts/regenerate-client.mjs`.
  Refresh the page after installing or removing.

Installing or removing refolds sessions under the new rules (`stateVersion`
is two above the shipped one); removal folds them back to shipped semantics.
