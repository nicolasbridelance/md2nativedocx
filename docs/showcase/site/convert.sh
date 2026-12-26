#!/usr/bin/env bash
# Converts the sources of the home page's captures with this checkout's CLI (see README.md):
# the French ones, or the English ones with "en".
# Needs Pandoc on PATH or MD2NATIVEDOCX_PANDOC_BIN.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/../../.."
cli="node $root/packages/cli/bin/md2nativedocx.mjs"
case "${1:-fr}" in
  fr) out="$here/out"; shapes="$here/../wow-src/formes.md"; smartart="$here/../wow-src/smartart.md"; charts="$here/graphiques.md"; src="$here" ;;
  en) out="$here/out/en"; src="$here/en"; shapes="$src/shapes.md"; smartart="$src/smartart.md"; charts="$src/charts.md" ;;
  *) echo "usage: convert.sh [fr|en]" >&2; exit 2 ;;
esac
mkdir -p "$out"
# The names in out/ are the same in both languages: shoot.ps1 opens them.
for ext in docx pptx; do MD2NATIVEDOCX_LANDSCAPE_DIAGRAMS=1 $cli "$shapes" -o "$out/formes.$ext"; done
$cli "$smartart" -o "$out/smartart.docx"
$cli "$charts" -o "$out/graphiques.docx"
for f in document pandoc; do $cli "$src/$f.md" -o "$out/$f.docx"; done
$cli "$src/odt.md" -o "$out/formes.odt"
