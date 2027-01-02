#!/usr/bin/env bash
# Serves the three.js editor from the mrdoob/three.js repository at a pinned commit, on
# http://127.0.0.1:8111/editor/ (or the port given), for the paths in this folder to replay on.
#
#   bash examples/three-editor/serve.sh <folder> [port]
#
# Needs git, curl and Node 22. The repository holds the built library (build/), so nothing is
# built; only editor/, build/, examples/jsm/ and files/ are checked out. The editor imports three
# modules from cdn.jsdelivr.net: this fetches the same versions from npm and GitHub and points
# the editor's import map at them, so the editor loads with no other site. Run it again at will:
# it skips what is already there. The server logs to <folder>/serve.log; stop it with:
# pkill -f tcp://127.0.0.1:<port>
set -euo pipefail
DIR=${1:?usage: serve.sh <folder> [port]}
PORT=${2:-8111}
REPO=https://github.com/mrdoob/three.js
COMMIT=631b2cbac5456bc34d128fdb139f682f29c2da7b # dev on 2 January 2027, r189dev

if [ ! -d "$DIR/.git" ]; then
  git init -q "$DIR"
  git -C "$DIR" sparse-checkout set editor build examples/jsm files
  git -C "$DIR" fetch -q --depth 1 --filter=blob:none "$REPO" "$COMMIT"
  git -C "$DIR" -c advice.detachedHead=false checkout -q FETCH_HEAD
fi
cd "$DIR"

if [ ! -f vendor/draco_encoder.js ]; then
  mkdir -p vendor/tmp
  (cd vendor/tmp && npm pack -q three-gpu-pathtracer@0.0.23 three-mesh-bvh@0.7.4 > /dev/null)
  tar -xzf vendor/tmp/three-gpu-pathtracer-0.0.23.tgz -O package/build/index.module.js > vendor/three-gpu-pathtracer.module.js
  tar -xzf vendor/tmp/three-mesh-bvh-0.7.4.tgz -O package/build/index.module.js > vendor/three-mesh-bvh.module.js
  curl -fsSL -o vendor/draco_encoder.js https://raw.githubusercontent.com/google/draco/1.5.7/javascript/draco_encoder.js
  rm -rf vendor/tmp
fi
sed -i \
  -e 's#https://cdn.jsdelivr.net/npm/three-gpu-pathtracer@0.0.23/build/index.module.js#../vendor/three-gpu-pathtracer.module.js#' \
  -e 's#https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.7.4/build/index.module.js#../vendor/three-mesh-bvh.module.js#' \
  -e 's#https://cdn.jsdelivr.net/gh/google/draco@1.5.7/javascript/draco_encoder.js#../vendor/draco_encoder.js#' \
  editor/index.html

up() { node -e "fetch('http://127.0.0.1:$PORT/editor/').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"; }
if ! up; then
  nohup npx --yes serve@14.2.8 -n --no-port-switching -l "tcp://127.0.0.1:$PORT" . > serve.log 2>&1 &
  for _ in $(seq 60); do up && break; sleep 1; done
fi
up && echo "three.js editor: http://127.0.0.1:$PORT/editor/"
