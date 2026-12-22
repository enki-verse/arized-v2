# Checking Ouranos by eye

Needs `npm i --no-save playwright-core`, Google Chrome, and Python with Pillow and numpy.

- `./shoot.sh '{"court":{"x":0,"z":47,"yaw":0,"pitch":0.1,"t":10}}' 1440x900` stills into /tmp/o, with a contact sheet at /tmp/o/m.jpg. `MOBILE=1` uses the phone version.
- `./turn.sh` checks that clouds and mist hold still as you turn.
- `node tris.mjs '[{"x":0,"z":56,"yaw":0}]'` triangles and draw calls (use `MOBILE=1`; the dev server must be running).
