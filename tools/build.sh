#!/usr/bin/env bash
# Builds dist/ packages from the source pack folders.
set -euo pipefail
cd "$(dirname "$0")/.."
V=${1:-2.0.0}
rm -f dist/*_v$V.*
(zip -qr -X "dist/RyzenMinerHelmets_BP_v$V.mcpack" RyzenMinerHelmets_BP -x '*.DS_Store')
(zip -qr -X "dist/RyzenMinerHelmets_RP_v$V.mcpack" RyzenMinerHelmets_RP -x '*.DS_Store')
(zip -qr -X "dist/RyzenMinerHelmets_v$V.mcaddon" RyzenMinerHelmets_BP RyzenMinerHelmets_RP -x '*.DS_Store')
ls -l dist
