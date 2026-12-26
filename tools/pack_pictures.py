"""Pictures for phones, packed the way a phone's graphics chip reads them (ASTC). They take about an eighth of the memory of a
webp once unpacked, and the page never has to unpack them itself. Every phone that lacks ASTC still gets the webp.
  pip install astc-encoder-py pillow numpy;  python tools/pack_pictures.py [part of a name ...]      after any change to public/tex, public/light or the clouds
A .astcz is gzip of: "ASTC", block size (one byte), number of sizes (one byte), width and height (two bytes each), then the blocks of every size, largest first."""
import gzip, struct, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
from astc_encoder import ASTCConfig, ASTCContext, ASTCImage, ASTCProfile, ASTCQualityPreset, ASTCSwizzle, ASTCType
PUBLIC = Path(__file__).resolve().parent.parent / "public"

def jobs():
    """(picture, packed file, block size, is a colour, turned upside down). A small version made for phones is the one that is packed."""
    for f in sorted((PUBLIC / "tex").glob("*.webp")):
        n = f.stem
        if n.endswith("-s") or (n.endswith("_nrm") and f.with_name(n + "-s.webp").exists()): continue
        yield f, f.with_suffix(".astcz"), 8 if n.endswith("_rgh") or (n.endswith("_col") and Image.open(f).width >= 768 and n != "turf_col") else 6, n.endswith("_col"), not n.startswith("scan-")
    for f in sorted((PUBLIC / "tex").glob("*_nrm-s.webp")): yield f, f.with_name(f.stem[:-2] + ".astcz"), 6, False, not f.stem.startswith("scan-")
    for f in sorted((PUBLIC / "light").glob("*-s.webp")): yield f, f.with_name(f.stem[:-2] + ".astcz"), 8, True, False
    for f in sorted((PUBLIC / "models").glob("cumulus-*.webp")): yield f, f.with_suffix(".astcz"), 8, False, True

to_linear = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
to_srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)
def smaller(a, w, h):
    return np.dstack([np.asarray(Image.fromarray(a[..., i]).resize((w, h), Image.BOX)) for i in range(4)])
def pack(job):
    src, dst, block, colour, flip = job
    im = Image.open(src).convert("RGBA"); im = im.transpose(Image.FLIP_TOP_BOTTOM) if flip else im
    a = np.asarray(im, np.float32) / 255; w, h = im.size
    if colour: a[..., :3] = to_linear(a[..., :3])
    n = int(np.log2(max(w, h))) + 1; out = [struct.pack("<4sBBHH", b"ASTC", block, n, w, h)]
    ctx = ASTCContext(ASTCConfig(ASTCProfile.LDR_SRGB if colour else ASTCProfile.LDR, block, block, 1, ASTCQualityPreset.THOROUGH))
    for i in range(n):
        lw, lh = max(1, w >> i), max(1, h >> i)
        if i: a = smaller(a, lw, lh)
        q = a.copy()
        if colour: q[..., :3] = to_srgb(q[..., :3])
        raw = (np.clip(q, 0, 1) * 255 + 0.5).astype(np.uint8)
        out.append(ctx.compress(ASTCImage(ASTCType.U8, lw, lh, 1, raw.tobytes()), ASTCSwizzle.from_str("RGBA")))
    z = gzip.compress(b"".join(out), 9, mtime=0); dst.write_bytes(z)
    return f"{dst.relative_to(PUBLIC)} {w}x{h} block {block}: {len(z) // 1024} KB (webp {src.stat().st_size // 1024} KB)"
if __name__ == "__main__":
    todo = [j for j in jobs() if not sys.argv[1:] or any(k in str(j[1].relative_to(PUBLIC)) for k in sys.argv[1:])]
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(pack, todo): print(line, flush=True)
