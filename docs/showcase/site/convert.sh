#!/usr/bin/env bash
# Converts the sources of the home page's captures with this checkout's CLI (see README.md).
# Needs Pandoc on PATH or MD2NATIVEDOCX_PANDOC_BIN.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/../../.."
cli="node $root/packages/cli/bin/md2nativedocx.mjs"
out="$here/out"; mkdir -p "$out"
wow="$here/../wow-src"
for ext in docx pptx; do MD2NATIVEDOCX_LANDSCAPE_DIAGRAMS=1 $cli "$wow/formes.md" -o "$out/formes.$ext"; done
$cli "$wow/smartart.md" -o "$out/smartart.docx"
for f in graphiques document pandoc; do $cli "$here/$f.md" -o "$out/$f.docx"; done
$cli "$here/odt.md" -o "$out/formes.odt"
