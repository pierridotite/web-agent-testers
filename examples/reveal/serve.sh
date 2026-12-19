#!/usr/bin/env bash
# Serves the reveal.js demo deck (demo.html) from the hakimel/reveal.js repository at a pinned
# commit, on http://127.0.0.1:8107/ (or the port given), for the paths in this folder to replay on.
#
#   bash examples/reveal/serve.sh <folder> [port]
#
# Needs git and Node 22. The repository holds its built files (dist/), so nothing is installed or
# built. Run it again at will: it skips the clone and the server when they are already there. The
# server logs to <folder>/serve.log; stop it with: pkill -f tcp://127.0.0.1:<port>
set -euo pipefail
DIR=${1:?usage: serve.sh <folder> [port]}
PORT=${2:-8107}
REPO=https://github.com/hakimel/reveal.js
COMMIT=e240e175232fa2de660a02bc0d7bf5f655b159bb # main on 19 December 2026, after 6.0.2

if [ ! -d "$DIR/.git" ]; then
  git init -q "$DIR"
  git -C "$DIR" fetch -q --depth 1 "$REPO" "$COMMIT"
  git -C "$DIR" -c advice.detachedHead=false checkout -q FETCH_HEAD
fi
cd "$DIR"

# serve would answer /demo.html with a redirect to /demo: keep the addresses the paths use
[ -f serve.json ] || echo '{ "cleanUrls": false }' > serve.json

up() { node -e "fetch('http://127.0.0.1:$PORT/demo.html').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"; }
if ! up; then
  nohup npx --yes serve@14.2.8 -n --no-port-switching -l "tcp://127.0.0.1:$PORT" . > serve.log 2>&1 &
  for _ in $(seq 60); do up && break; sleep 1; done
fi
up && echo "reveal.js demo: http://127.0.0.1:$PORT/demo.html"
