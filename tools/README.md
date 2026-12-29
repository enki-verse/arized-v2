# Checking Ouranos by eye

Needs `npm i --no-save playwright-core`, Google Chrome, and Python with Pillow and numpy.

- `./shoot.sh '{"court":{"x":0,"z":47,"yaw":0,"pitch":0.1,"t":10}}' 1440x900` stills into /tmp/o, with a contact sheet at /tmp/o/m.jpg. `MOBILE=1` uses the phone version.
- `./turn.sh` checks that clouds and mist hold still as you turn.
- `node look.mjs [rotunda|hall|small|wide]` looks closely at a painting with real clicks, taps, pinches and Esc (`MOBILE=1` for a phone); `node look-live.mjs` does it on the running page, with Back and the painting's own page.
- `PW=<folder with playwright-core> node --experimental-strip-types tools/studio.mjs` (in the repo, after a build) goes through the whole studio desk with the real functions, a throwaway store and a stand-in for Claude: arranging and opening an exhibition, the draft in 3D, recordings, paintings, exhibitions, replies, Publish, and what the build plugin takes in. `tools/desk.mjs` does the lock and enquiries. `tools/letters.mjs` does the letters list, the welcome and sending, against a stand-in for Resend, so nothing is ever really sent.
- `PW=<folder with playwright-core and miniflare@4> node --experimental-strip-types tools/originals.mjs` does the full-size pictures, with the real worker in front of a stand-in bucket.
- `node loading.mjs [Mbit/s] [address]` times a phone visit to a built copy on a slow connection.
- `node walk.mjs` walks every path with real collisions on both lands, goes into the chapel and the library, and tries to walk off the edges and over the sides of the bridges.
- `node phone.mjs` makes a phone's visit by touch on a built site (`npx astro preview --port 4322`): in, to the library over the map, a page that the phone closes by itself, back to the same place, and into the book.
- `node house.mjs` checks the house on the hill as visitors get it: the great room is not there from afar, comes on the way up, the doors open, "The Castle" is found on the balcony and lights a point of the star, the eight blackboards in the wings can be read and light the rest, so can the large one on the wall, and a phone lets the room go again (`MOBILE=1`).
- `node library.mjs` jumps to Vatel's library on the map, walks in, reads the book, closes it and comes back after a reload (`MOBILE=1` for a phone).
- `node tris.mjs '[{"x":0,"z":56,"yaw":0}]'` triangles and draw calls (use `MOBILE=1`; the dev server must be running).

## Baking the light

All the buildings carry light calculated in Blender; the sun itself is drawn live. Redo this after changing the shape of those buildings (colours and textures don't need it).

1. `python3 -m venv ~/bvenv && ~/bvenv/bin/pip install bpy scipy pillow`
2. With the dev server running: `node tools/export-bake.mjs /tmp/bake`
3. Copy `scan-olive.glb`, `scan-fig.glb`, `scan-laurel.glb`, `scan-pine.glb`, `scan-blossom.glb` and `scan-rocks.glb`, as written by `blender/scan_trees.py`, `blender/stone_pine.py` and `blender/scan_rocks.py`, into `/tmp/bake`.
4. For each area: `~/bvenv/bin/python blender/bake.py <court|rotunda|hall-e|hall-w|outer|ground|columns> 1536 24`, and on the second land `<benches|house|wings|great|library|study|garden|cloister|studio|theatre|far-ground>` (`outer` is the chapel, the two round temples and the lookout benches; `outer`, `ground`, `far-ground` and the rotunda are baked at 2048; `study` is the library's room, lit by its coloured windows) (about two minutes each on four cores).
5. `PYTHON=~/bvenv/bin/python tools/finish-bake.sh` writes `public/light` and `public/models/baked-*.glbz`.

`/gallery?shot&raw` shows the scene without the baked light. The scans come from [Poly Haven](https://polyhaven.com) (CC0). The rope and plank pictures of the bridges are written by `blender/rope.py`, the turf on the ground by `blender/turf.py`; the weeping willow by `blender/willow.py`, in a fine version for computers and a lighter one for phones, and the cedars of the cloister by `blender/cedar.py` in the same way. The statue, the hooded figure, the heron and the small birds come from `blender/figures.py`.

`node tools/garden.mjs [walk|live]` walks to every place of the garden with real collisions, and tries the frame, the telescope, the library's lamp and the map. `node tools/places.mjs` does the same for the cloister, the studio, the sky theatre and the letterbox: it sits on the bench, turns the radio, mixes paints and waits for the ring to fill. `node --import tsx tools/below.mjs` walks down into the caverns, through the glasshouse and into the courtyard, to a step before each of their seventeen paintings, checks that nobody walks off the balcony, turns the evening on and off, and lights the whole star to see the library's ending come and go; with `MOBILE=1` it checks that on a phone the glasshouse and courtyard always stand, and the caverns come and go with the visitor. `window.__ouranos.end()` and `.evening(true)` in the `?shot` view show the ending and the evening at once, and a view in `shoot.sh` can run one first with `"pre"`.

## Making the clouds

`python3 -m venv ~/cvenv && ~/cvenv/bin/pip install numpy scipy numba pillow`, then `~/cvenv/bin/python blender/cumulus.py public/models` (about five minutes; add `0.5 a1` for a quick half-size look at one cloud in another folder). Each cloud is lit for one bearing of the sun, so redo them if `SUN_DIR` changes. Afterwards run `./turn.sh`.

## Phones

A phone closes a page that takes too much memory and loads it again from the start. `src/scripts/ouranos/lean.ts` keeps the gallery small (small pictures of far paintings, no second copies, a slimmer shadow map), `pace.ts` times the frames and fits the detail to the device (`/gallery?shot&pace=0` to `4` shows each level), `squares.ts` draws scattered things only near the visitor, and `page-life.ts` brings visitors back to where they were. `window.__ouranos.weigh()` in the `?shot` view lists what fills the memory.

`pack_pictures.py` packs the pictures of `public/tex`, `public/light` and the clouds for phones (ASTC, `.astcz`): run it after changing any of them, or phones keep the old one. `src/scripts/ouranos/packed.ts` reads them.
