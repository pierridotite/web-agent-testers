#!/usr/bin/env bash
# Serves the draw.io editor (src/main/webapp) from the jgraph/drawio repository at a pinned
# commit, on http://127.0.0.1:8110/ (or the port given), for the paths in this folder to replay on.
#
#   bash examples/drawio/serve.sh <folder> [port]
#
# Needs git and Node 22. The repository holds the built editor, so nothing is installed or
# built; only src/main/webapp is checked out. Run it again at will: it skips the clone and the
# server when they are already there. The server logs to <folder>/serve.log; stop it with:
# pkill -f tcp://127.0.0.1:<port>
set -euo pipefail
DIR=${1:?usage: serve.sh <folder> [port]}
PORT=${2:-8110}
REPO=https://github.com/jgraph/drawio
COMMIT=c469b6c967fa21b18da2ceb4124e20587dcbdc23 # dev on 29 December 2026, draw.io 33.0.9

if [ ! -d "$DIR/.git" ]; then
  git init -q "$DIR"
  git -C "$DIR" sparse-checkout set src/main/webapp
  git -C "$DIR" fetch -q --depth 1 --filter=blob:none "$REPO" "$COMMIT"
  git -C "$DIR" -c advice.detachedHead=false checkout -q FETCH_HEAD
fi
cd "$DIR/src/main/webapp"

up() { node -e "fetch('http://127.0.0.1:$PORT/').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"; }
if ! up; then
  nohup npx --yes serve@14.2.8 -n --no-port-switching -l "tcp://127.0.0.1:$PORT" . > "$DIR/serve.log" 2>&1 &
  for _ in $(seq 60); do up && break; sleep 1; done
fi
up && echo "draw.io: http://127.0.0.1:$PORT/?offline=1&stealth=1"
