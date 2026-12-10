#!/usr/bin/env bash
# Builds the VitePress documentation (vitepress.dev) with VitePress itself, from the vuejs/vitepress
# repository at a pinned commit, and serves it on http://127.0.0.1:8104/ (or the port given) for
# the paths in this folder to replay on.
#
#   bash examples/vitepress/serve.sh <folder> [port]
#
# Needs git and Node 22: pnpm comes through corepack, from the npm registry. Run it again at will:
# it skips the clone, the build and the server when they are already there. The server logs to
# <folder>/serve.log; stop it with: pkill -f tcp://127.0.0.1:<port>
set -euo pipefail
DIR=${1:?usage: serve.sh <folder> [port]}
PORT=${2:-8104}
REPO=https://github.com/vuejs/vitepress
COMMIT=9ef5c7c7c58a90a8de7db6a799c9e8b8e06c257f # main on 8 December 2026, VitePress 2.0.0-alpha.21

if [ ! -d "$DIR/.git" ]; then
  git init -q "$DIR"
  git -C "$DIR" fetch -q --depth 1 "$REPO" "$COMMIT"
  git -C "$DIR" -c advice.detachedHead=false checkout -q FETCH_HEAD
fi
cd "$DIR"

if [ ! -f docs/.vitepress/dist/index.html ]; then
  # The only change to the repository, in docs/.vitepress/config.ts: search uses VitePress's own
  # local index instead of Algolia (and its Ask AI panel), and the Fathom analytics script and
  # the Carbon ads are left out. The site then makes no request outside 127.0.0.1, and search
  # works offline and gives the same results at every run.
  node -e '
    const fs = require("fs");
    const file = "docs/.vitepress/config.ts";
    const config = fs.readFileSync(file, "utf8")
      .replace(/\n\s*\[.script., \{ src: .https:\/\/cdn\.usefathom\.com[^\n]*/, "")
      .replace(/search: \{\s*provider: .algolia.[\s\S]*?\n    \},\n/, "search: { provider: \"local\" },\n")
      .replace(/,?\s*carbonAds: \{[^}]*\}/, "");
    if (/usefathom|algolia|carbonAds/.test(config)) throw new Error(`${file} did not change as expected`);
    fs.writeFileSync(file, config);'
  # pnpm at the version the repository asks for (its packageManager field), with no global install
  mkdir -p .corepack
  corepack enable --install-directory .corepack pnpm
  export PATH="$PWD/.corepack:$PATH" COREPACK_ENABLE_DOWNLOAD_PROMPT=0
  PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 pnpm install --frozen-lockfile
  # VitePress itself, then the docs with it. Upstream's "build" script also type-checks VitePress
  # and checks its package, which the docs do not need.
  pnpm exec tsdown
  pnpm -F=docs build
fi

up() { node -e "fetch('http://127.0.0.1:$PORT/').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"; }
if ! up; then
  # serve answers /guide/routing with guide/routing.html: the site uses clean URLs
  nohup npx --yes serve@14.2.8 -n -L --no-port-switching -l "tcp://127.0.0.1:$PORT" docs/.vitepress/dist > serve.log 2>&1 &
  for _ in $(seq 60); do up && break; sleep 1; done
fi
up && echo "VitePress docs: http://127.0.0.1:$PORT/"
