"""Pictures for the rope bridges (plain Python with numpy, scipy and pillow; no Blender).

  python rope.py <folder with old_planks_02_diff_1k.png and old_planks_02_nor_gl_1k.png from polyhaven.com, CC0>

Writes public/tex/rope_* (laid rope of three strands: round it left to right, along it upwards, one third of a turn of the lay)
and public/tex/old_planks_02_*.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "tex")
W, H = 512, 256
rng = np.random.default_rng(7)
u, v = np.meshgrid((np.arange(W) + .5) / W, (np.arange(H) + .5) / H)

def noise(sx, sy):
    n = gaussian_filter(rng.standard_normal((H, W)), (sy, sx), mode="wrap"); return n / n.std()

# strands climb round the rope; across each one its yarns lie the other way, so on the surface they run almost straight along it
wob = .012 * noise(40, 30)
p = (3 * u + v + wob) % 1
x = 2 * p - 1                                            # across a strand, -1 to 1
strand = np.sqrt(np.clip(1 - .93 * x ** 2, 0, 1))
yarns = 7
q = (yarns * p + 6 * u + .05 * noise(10, 40)) % 1        # keeps its seam: whole numbers round and along
yarn = np.sqrt(np.clip(1 - (2 * q - 1) ** 2, 0, 1))
fibre = .5 * noise(.7, 9) + .35 * noise(1.1, 24) + .2 * noise(3, 3)
height = strand * 26 + yarn * 3.2 * strand + fibre * .55
gy, gx = np.gradient(np.pad(height, 4, mode="wrap")); gx, gy = gx[4:-4, 4:-4], gy[4:-4, 4:-4]
n = np.stack([-gx * .42, gy * .42, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
Image.fromarray(((n * .5 + .5) * 255 + .5).astype(np.uint8)).save(f"{PUB}/rope_nrm.webp", quality=90, method=6)
Image.fromarray(((n * .5 + .5) * 255 + .5).astype(np.uint8)).resize((W // 2, H // 2), Image.BOX).save(f"{PUB}/rope_nrm-s.webp", quality=88, method=6)

shade = np.clip(.18 + .82 * strand ** 1.3, 0, 1) * (.72 + .28 * yarn) * (1 + .1 * fibre)
grey = np.clip(.45 + .22 * noise(26, 26) + .08 * noise(2, 14), 0, 1)[..., None]       # sun and rain have bleached it in places
col = (np.array([.60, .47, .30]) * (1 - grey) + np.array([.60, .55, .46]) * grey) * shade[..., None]
Image.fromarray((np.clip(col, 0, 1) ** (1 / 1.25) * 255 + .5).astype(np.uint8)).save(f"{PUB}/rope_col.webp", quality=88, method=6)

if len(sys.argv) > 1:
    f = sys.argv[1]
    Image.open(f"{f}/old_planks_02_diff_1k.png").convert("RGB").save(f"{PUB}/old_planks_02_col.webp", quality=84, method=6)
    im = Image.open(f"{f}/old_planks_02_nor_gl_1k.png").convert("RGB")
    im.save(f"{PUB}/old_planks_02_nrm.webp", quality=84, method=6); im.resize((512, 512), Image.BOX).save(f"{PUB}/old_planks_02_nrm-s.webp", quality=84, method=6)
