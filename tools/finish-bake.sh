#!/bin/bash
# After blender/bake.py: mix the light and compress the baked models into public/.   finish-bake.sh [folder, default /tmp/bake]
HERE="$(cd "$(dirname "$0")" && pwd)"; DIR="${1:-/tmp/bake}"
"${PYTHON:-python3}" "$HERE/../blender/bake_pack.py" "$DIR"
for a in court rotunda hall-e hall-w outer benches house wings great library study; do [ -f "$DIR/baked-$a.glb" ] && node "$HERE/pack.mjs" "$DIR/baked-$a.glb" "$HERE/../public/models/baked-$a.glbz" > /dev/null || { [ -f "$DIR/baked-$a.glb" ] && echo "NOT PACKED: $a (run from a folder with the packing modules, see README)"; }; done
ls -la "$HERE"/../public/models/baked-* "$HERE"/../public/light/
