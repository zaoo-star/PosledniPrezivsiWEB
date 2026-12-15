#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
work="${1:-vozidla}"
SAMPLES=32 SIZE=576 blender -b -t 7 --python-exit-code 1 -P tools/les/vozidla.py -- "$work" 0 1 2 3
# Všechny podvozky mají v každém výřezu stejný bod dotyku se zemí.
montage "$work"/v{0,1,2,3}-{0,1,2}.png -tile 3x4 -geometry 576x576+0+0 -background none -define webp:method=6 -quality 94 hra/rez/les-vozidla.webp
