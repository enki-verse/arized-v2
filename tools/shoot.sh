#!/bin/bash
HERE="$(cd "$(dirname "$0")" && pwd)"
# ensure dev server, then shoot: shoot.sh '<views json>' [size] ; MOBILE=1 for phone
if [ "$(curl -s -o /dev/null -w '%{http_code}' -m 5 localhost:4321/gallery)" != "200" ]; then
  cd "$HERE/.." && (npx astro dev stop >/dev/null 2>&1; true); (nohup npx astro dev --port 4321 > /tmp/astro-dev.log 2>&1 &); sleep 10
fi
cd "$HERE" && mkdir -p /tmp/o && rm -f /tmp/o/o-*; timeout 580 node ouranos.mjs http://localhost:4321 /tmp/o "$1" ${2:-1440x900} 2>&1 | grep -v "GPU stall" | grep -iA5 "error\|exception" | head -12
cd /tmp/o && python3 -c "
from PIL import Image
import glob
fs=sorted(glob.glob('o-*.jpg'))
if not fs: raise SystemExit('no shots')
w,h=Image.open(fs[0]).size; s=720/w if w>h else 300/w; tw,th=int(w*s),int(h*s); cols=2 if w>h else 4
ims=[Image.open(f).resize((tw,th)) for f in fs]
rows=(len(ims)+cols-1)//cols
m=Image.new('RGB',(tw*min(cols,len(ims)),th*rows))
for i,im in enumerate(ims): m.paste(im,((i%cols)*tw,(i//cols)*th))
m.save('m.jpg',quality=85)"
