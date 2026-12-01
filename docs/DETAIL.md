# dsh-git-log-worktree — change-request panel upgrades

This bundle replaces the `forge-panel` row of the "Change requests &
worktrees" bundle; every other row still loads from the shipped packages.
Three upgrades:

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
- `client.js` is a patched copy of the official panel build; a DSH upgrade
  that reshapes the panel package fails this bundle loudly — update or
  remove it then. Refresh the page after installing or removing.

Installing or removing refolds sessions under the new rules (`stateVersion`
is two above the shipped one); removal folds them back to shipped semantics.
