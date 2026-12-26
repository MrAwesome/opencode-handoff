#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
src="$repo_dir/.config/opencode"
host="${1:-}"

if [[ "$host" == "-h" || "$host" == "--help" ]]; then
  cat <<'EOF'
Usage: ./install.sh [user@host]

Install the OpenCode handoff agent, command, and plugin.
With no argument, installs locally. With user@host, installs over SSH.
EOF
  exit 0
fi

files=(
  agents/handoff.md
  commands/handoff.md
  plugins/handoff
)

verify_script='
set -eu
target="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
missing=0
for f in agents/handoff.md commands/handoff.md plugins/handoff/server.ts plugins/handoff/tui.ts; do
  if [ ! -f "$target/$f" ]; then
    echo "missing: $target/$f" >&2
    missing=1
  fi
done
if [ "$missing" -ne 0 ]; then
  exit 1
fi
echo "Installed handoff files under $target"
if command -v opencode >/dev/null 2>&1; then
  loaded=0
  i=0
  while [ "$i" -lt 5 ]; do
    if opencode plugin list 2>/dev/null | grep -q "handoff.server"; then
      loaded=1
      break
    fi
    i=$((i + 1))
    sleep 1
  done
  if [ "$loaded" -eq 1 ]; then
    echo "Verified: handoff.server plugin loads"
  else
    echo "Warning: opencode found, but handoff.server is not listed yet; run /reload or restart OpenCode." >&2
  fi
else
  echo "Skipped plugin load check: opencode not on PATH"
fi
'

if [[ -n "$host" ]]; then
  remote_script='
set -eu
target="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
mkdir -p "$target"
tar -C "$target" -xf -
'"$verify_script"
  tar -C "$src" -cf - "${files[@]}" | ssh "$host" "$remote_script"
else
  target="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
  mkdir -p "$target"
  tar -C "$src" -cf - "${files[@]}" | tar -C "$target" -xf -
  bash -c "$verify_script"
fi
