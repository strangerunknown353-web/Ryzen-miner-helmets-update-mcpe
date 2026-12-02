#!/usr/bin/env bash
# Runs the script tests against a tiny fake of @minecraft/server (no Minecraft needed).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf -- "${WORK:?}"' EXIT
mkdir -p "$WORK/node_modules/@minecraft/server"
cp "$ROOT/tools/sim/mock_server.js" "$WORK/node_modules/@minecraft/server/index.js"
echo '{"name":"@minecraft/server","type":"module","main":"index.js"}' > "$WORK/node_modules/@minecraft/server/package.json"
cp "$ROOT"/RyzenMinerHelmets_BP/scripts/*.js "$WORK/"
cp "$ROOT"/tools/sim/test_*.mjs "$WORK/"
cd "$WORK"
for t in test_*.mjs; do echo "== $t"; node "$t"; done
