#!/bin/sh
# Variant E · full bake: every mode, then encode. Usage: sh bake-all.sh <raw dir> <python with pillow/numpy/scipy>
set -e
HERE=$(cd "$(dirname "$0")" && pwd); RAW=${1:-$HERE/_raw}; PY=${2:-python3}
B=/Applications/Blender.app/Contents/MacOS/Blender
T0=$(date +%s)
$B -b --factory-startup -P "$HERE/bake.py" -- turntable --samples 56 --out "$RAW" | grep '\[bake\]'
$B -b --factory-startup -P "$HERE/bake.py" -- hero --out "$RAW" | grep '\[bake\]'
$B -b --factory-startup -P "$HERE/bake.py" -- card --out "$RAW" | grep '\[bake\]'
$B -b --factory-startup -P "$HERE/bake.py" -- lineup --out "$RAW" | grep '\[bake\]'
$B -b --factory-startup -P "$HERE/bake.py" -- foto --out "$RAW" | grep '\[bake\]'
T1=$(date +%s); echo "[bake-all] blender wall: $((T1-T0)) s"
"$PY" "$HERE/encode.py" "$RAW" all
echo "[bake-all] encode: $(( $(date +%s)-T1 )) s"
