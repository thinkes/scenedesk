#!/bin/sh
# scenedesk bootstrap, used by the Claude Code and Agent Skills entries: it finds or fetches the scenedesk library,
# checks the machine, and prints SCENEDESK=<path> on its last line. It never installs system software.
#
#   sh bootstrap.sh          find the library (cloning it the first time), then run `scenedesk doctor`
#   sh bootstrap.sh update   the same, after updating the library (git pull --ff-only) and bringing the skill
#                            entries installed in ~/.agents/skills and ~/.claude/skills up to date with it
#
# SCENEDESK_HOME   the user's scenedesk folder (default ~/.scenedesk); the library lives in $SCENEDESK_HOME/lib
# SCENEDESK_REPO   where to clone the library from, the first time (default: scenedesk on GitHub; empty: never)
set -u
home="${SCENEDESK_HOME:-$HOME/.scenedesk}"
lib="$home/lib"
repo="${SCENEDESK_REPO-https://github.com/thinkes/scenedesk.git}"
say() { printf '%s\n' "$*"; }
fail() { say "scenedesk bootstrap: $*" >&2; exit 1; }

command -v node >/dev/null 2>&1 || fail "Node 22 or later is needed, and node is not on the PATH. Install it, then run this again."
major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
[ "$major" -ge 22 ] 2>/dev/null || fail "Node 22 or later is needed; this is Node $(node -v 2>/dev/null). Update it, then run this again."

if [ ! -f "$lib/cli/scenedesk.mjs" ]; then
  [ -e "$lib" ] && fail "$lib exists but holds no scenedesk library; move it away, then run this again."
  [ -n "$repo" ] || fail "the scenedesk library is not in $lib yet, and SCENEDESK_REPO is empty, so it is not fetched. Unset SCENEDESK_REPO to clone it from GitHub, set it to another address, or link a working copy there with \`npm run dev-link\`."
  command -v git >/dev/null 2>&1 || fail "git is needed to fetch the library, and it is not on the PATH."
  mkdir -p "$home" || fail "cannot create $home"
  # the latest commit only: the history is for working on scenedesk, not for using it (a folder on this
  # machine is cloned whole, as git does anyway)
  if [ -d "$repo" ]; then depth=""; else depth="--depth 1"; fi
  git clone --quiet $depth "$repo" "$lib" || fail "could not clone $repo into $lib"
  say "cloned the scenedesk library into $lib"
elif [ "${1:-}" = update ]; then
  if [ -L "$lib" ]; then
    say "$lib is a development link: not updated"
  elif git -C "$lib" pull --ff-only --quiet; then
    say "updated the scenedesk library"
  else
    say "could not update the library (local changes?); carrying on with it as it is"
  fi
  # the entries are copies: bring the installed ones up to date with the library (a running copy of this file is
  # replaced in one step, so this shell carries on reading the old one)
  node "$lib/cli/scenedesk.mjs" skill install --refresh || say "could not refresh the installed skill entries; carrying on"
fi

node "$lib/cli/scenedesk.mjs" doctor
status=$?
if [ "$status" -ne 0 ]; then
  say "scenedesk doctor reported something missing (exit $status), above. \`node \"$lib/cli/scenedesk.mjs\" setup\` shows what it would download for scenedesk's own pieces, and \`setup --yes\` installs them; system software is the user's to install."
fi
say "SCENEDESK=$(cd "$lib" && pwd -P)"
