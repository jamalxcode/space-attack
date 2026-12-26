#!/bin/sh
# Re-renders every image in the game. Needs Blender 5+, Python with Pillow.
cd "$(dirname "$0")/.."
export ART_OUT="${ART_OUT:-$PWD/art/out}"
: "${ART_FONT:=$(find /Applications/Blender.app /usr/share/blender -path '*datafiles/fonts/Inter.woff2' 2>/dev/null | head -1)}"; export ART_FONT
mkdir -p "$ART_OUT"
run() { blender -b -P "art/$1.py" -- "$2" > "$ART_OUT/$1_$2.log" 2>&1; }
(run ships drone; run ships warden; run props type) &
(run ships moth; run ships misc; run ships boss; run props props; run props rock; run props light; run props tile) &
(run props boom0; run props boom1; run space 0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20) &
wait
python3 art/pack.py "$ART_OUT" assets
