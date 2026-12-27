# opencode-handoff

OpenCode V2 handoff workflow: `/handoff` asks outstanding questions, writes a concise implementation brief, starts a fresh `build` session, selects or creates a worktree when needed, and focuses the new session tab.

## Install

```bash
./install.sh                 # this machine
./install.sh user@host       # another machine over SSH
```

Installs the four runtime files under `${XDG_CONFIG_HOME:-$HOME/.config}/opencode/`. No config edit is required: OpenCode auto-discovers global agents, commands, and plugins. Requires OpenCode V2.5.1+ and `tar` (plus `ssh` for remote installs).

The installer checks the files landed and, if `opencode` is on `PATH`, checks that `handoff.server` loads. If it is not picked up yet, run `/reload` or restart OpenCode.

## Use

In an investigation session:

```text
/handoff
```

- Handoff document: `~/.opencode/tmp/handoff-docs/<repo>/<slug>.md`
- Implementer session title: `Handoff: <descriptive title>`
- Session switching: only the TUI currently viewing the source (investigation) session handles the new implementer session; other instances ignore it. Same-location handoffs focus the new session, while worktree/different-location handoffs open it in a background tab so the TUI's active location stays on the source checkout.
- Worktree: created when on `master`/`sdlgpu` (unless already in one), when another handoff session exists in the repo, or when a worktree name is supplied; an existing named worktree is reused.
- Document format and rationale live in `docs/` (reference only, not loaded at runtime).

## Files

```text
.config/opencode/agents/handoff.md         # primary Handoff agent
.config/opencode/commands/handoff.md       # /handoff command
.config/opencode/plugins/handoff/server.ts # session/worktree/title tool
.config/opencode/plugins/handoff/tui.ts    # focuses new session tab
```

Verify manually:

```bash
opencode plugin list | grep handoff.server
```
