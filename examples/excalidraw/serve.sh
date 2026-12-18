#!/usr/bin/env bash
# Builds the Excalidraw whiteboard app (excalidraw.com) from the excalidraw/excalidraw repository at a
# pinned commit, and serves it on http://127.0.0.1:8105/ (or the port given) for the paths in this
# folder to replay on.
#
#   bash examples/excalidraw/serve.sh <folder> [port]
#
# Needs git and Node 22: pnpm comes through corepack, from the npm registry. Run it again at will:
# it skips the clone, the build and the server when they are already there. The server logs to
# <folder>/serve.log; stop it with: pkill -f tcp://127.0.0.1:<port>
set -euo pipefail
DIR=${1:?usage: serve.sh <folder> [port]}
PORT=${2:-8105}
REPO=https://github.com/excalidraw/excalidraw
COMMIT=9743fa54f920249a594305c9306e8204b6dbeaf7 # main on 18 December 2026

if [ ! -d "$DIR/.git" ]; then
  git init -q "$DIR"
  git -C "$DIR" fetch -q --depth 1 "$REPO" "$COMMIT"
  git -C "$DIR" -c advice.detachedHead=false checkout -q FETCH_HEAD
fi
cd "$DIR"

if [ ! -f excalidraw-app/build/index.html ]; then
  # pnpm at the version the repository asks for (its packageManager field), with no global install
  mkdir -p .corepack
  corepack enable --install-directory .corepack pnpm
  export PATH="$PWD/.corepack:$PATH" COREPACK_ENABLE_DOWNLOAD_PROMPT=0
  pnpm install --frozen-lockfile
  # The build upstream uses for its Docker image: no Sentry, no tracking. Nothing is changed in the
  # repository. Collaboration, share links and the AI features need servers that are not there.
  pnpm build:app:docker
fi

up() { node -e "fetch('http://127.0.0.1:$PORT/').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"; }
if ! up; then
  nohup npx --yes serve@14.2.8 -n -L -s --no-port-switching -l "tcp://127.0.0.1:$PORT" excalidraw-app/build > serve.log 2>&1 &
  for _ in $(seq 60); do up && break; sleep 1; done
fi
up && echo "Excalidraw: http://127.0.0.1:$PORT/"
