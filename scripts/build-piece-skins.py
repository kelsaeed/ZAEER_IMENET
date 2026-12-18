"""Build the image piece skins from their source sheets.

Each source in art/piece-skins/<skin>.webp is a 3x2 sheet on a dark
background, in this order:

    lion      elephant   monkey
    bat       butterfly  ant

For each sheet this writes public/pieces/<skin>.webp, a sprite of masks
(alpha only, the colour comes from the player at runtime):

    columns  lion, elephant, monkey, bat, butterfly, ant (square slots),
             then the ant again in a 3:1 slot for its three-square body
    rows     0 body silhouette
             1 shading (how much darker each pixel is than the body)
             2 outline (body grown a little)
             3 selection halo (body grown more, soft)

The ant is not taken from the sheets: it is drawn for its three squares
(art/piece-skins/ant/ant-gen.mjs writes the SVGs, rendered to the PNGs
next to them at 2x in any browser), one faceted segment per square: head,
thorax with all six legs (the middle square, the one that acts), abdomen.
`lit` (carved relief) serves relief, heraldic and statue; `flat`
(outlined) serves emblem.

Run:  python scripts/build-piece-skins.py
"""

import hashlib
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art" / "piece-skins"
OUT = ROOT / "public" / "pieces"
# Content hashes of the sprites, appended to their URLs so a redrawn
# sprite is never served from a stale cache.
VERSIONS = ROOT / "src" / "components" / "pieceSpriteVersions.ts"
SKINS = ["relief", "heraldic", "statue", "emblem"]
ANT_FINISH = {"relief": "lit", "heraldic": "lit", "statue": "lit", "emblem": "flat"}

SLOT = 256                      # px per square slot
LONG = SLOT * 3                 # ant body slot width
ORDER = ["lion", "elephant", "monkey", "bat", "butterfly", "ant"]


def disk(r: int) -> np.ndarray:
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r


def split_sheet(lum: np.ndarray, bg: float):
    """The sheet's six pieces as (alpha, darkness) crops. Shapes are found
    on the whole sheet and each goes to the grid cell holding its centre,
    so a wingtip that crosses into the next cell stays with its animal."""
    H, W = lum.shape
    ramp = np.clip((lum - (bg + 10)) / 38.0, 0, 1)
    lab, n = ndimage.label(ramp > 0.5)
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    centres = ndimage.center_of_mass(np.ones_like(lab), lab, range(1, n + 1))
    owner = {}
    for k, ((cy, cx), size) in enumerate(zip(centres, sizes), start=1):
        if size < 40:
            continue                                   # specks
        owner.setdefault(min(1, int(cy * 2 // H)) * 3 + min(2, int(cx * 3 // W)), []).append(k)
    pieces = []
    for i in range(6):
        hard = np.isin(lab, owner.get(i, []))
        # Carved lines inside the body are dark but still part of the piece.
        solid = ndimage.binary_fill_holes(hard)
        core = ndimage.binary_erosion(solid, iterations=1)
        alpha = np.where(core, 1.0, ramp) * ndimage.binary_dilation(solid, iterations=2)
        body = lum[solid]
        ref = np.percentile(body, 92) if body.size else 255
        light = np.clip(lum / max(ref, 1), 0, 1)
        dark = np.clip((1 - light) * 1.05, 0, 1) * alpha
        ys, xs = np.nonzero(alpha > 0.02)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        pieces.append((alpha[y0:y1, x0:x1], dark[y0:y1, x0:x1]))
    return pieces


def ant_art(finish: str, layout: str, crop: bool):
    """Alpha and darkness of a rendered ant. The long one keeps its full
    frame so its waists stay on the square edges."""
    rgb = np.asarray(Image.open(SRC / "ant" / f"ant-{finish}-{layout}.png").convert("RGB"), np.float32)
    lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
    bg = float(np.median(lum[:4].ravel()))
    ramp = np.clip((lum - (bg + 10)) / 38.0, 0, 1)
    solid = ndimage.binary_fill_holes(ramp > 0.5)
    alpha = np.where(ndimage.binary_erosion(solid, iterations=1), 1.0, ramp)
    ref = np.percentile(lum[solid], 92)
    dark = np.clip((1 - np.clip(lum / ref, 0, 1)) * 1.05, 0, 1) * alpha
    if crop:
        ys, xs = np.nonzero(alpha > 0.02)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        alpha, dark = alpha[y0:y1, x0:x1], dark[y0:y1, x0:x1]
    return alpha, dark


def fit(arrs, w: int, h: int, margin: float):
    """Scale the crops into a w x h box, centred, keeping the aspect."""
    ch, cw = arrs[0].shape
    s = min(w * (1 - margin) / cw, h * (1 - margin) / ch)
    nw, nh = max(1, round(cw * s)), max(1, round(ch * s))
    out = []
    for a in arrs:
        img = Image.fromarray((a * 255).astype(np.uint8)).resize((nw, nh), Image.LANCZOS)
        box = np.zeros((h, w), np.float32)
        oy, ox = (h - nh) // 2, (w - nw) // 2
        box[oy:oy + nh, ox:ox + nw] = np.asarray(img, np.float32) / 255
        out.append(box)
    return out


def grow(alpha: np.ndarray, r: int, soft: float = 0) -> np.ndarray:
    g = ndimage.grey_dilation(alpha, footprint=disk(r))
    if soft:
        g = ndimage.gaussian_filter(g, soft)
    return np.clip(g, 0, 1)


def build(skin: str) -> None:
    rgb = np.asarray(Image.open(SRC / f"{skin}.webp").convert("RGB"), np.float32)
    lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
    border = np.concatenate([lum[:8].ravel(), lum[-8:].ravel(), lum[:, :8].ravel(), lum[:, -8:].ravel()])
    bg = float(np.median(border))

    sheet = np.zeros((4, SLOT, SLOT * 6 + LONG), np.float32)
    for i, (name, (alpha, dark)) in enumerate(zip(ORDER, split_sheet(lum, bg))):
        slots = [(i * SLOT, SLOT, 0.1, (alpha, dark))]
        if name == "ant":
            finish = ANT_FINISH[skin]
            slots = [(i * SLOT, SLOT, 0.08, ant_art(finish, "compact", True)),
                     (SLOT * 6, LONG, 0.0, ant_art(finish, "long", False))]
        for x0, w, margin, (al, dk) in slots:
            a, d = fit([al, dk], w, SLOT, margin)
            sheet[0, :, x0:x0 + w] = a
            sheet[1, :, x0:x0 + w] = d
            sheet[2, :, x0:x0 + w] = grow(a, 6)
            sheet[3, :, x0:x0 + w] = grow(a, 14, 3)

    rows = np.concatenate(list(sheet), axis=0)
    rgba = np.zeros(rows.shape + (4,), np.uint8)
    rgba[..., 3] = (rows * 255).round().astype(np.uint8)
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, "RGBA").save(OUT / f"{skin}.webp", "WEBP", lossless=True, method=6)
    print(f"{skin}: {(OUT / f'{skin}.webp').stat().st_size // 1024} KB")


def write_versions() -> None:
    lines = [f"  {s}: '{hashlib.sha1((OUT / f'{s}.webp').read_bytes()).hexdigest()[:10]}'," for s in SKINS]
    VERSIONS.write_text(
        "// Written by scripts/build-piece-skins.py: a content hash per sprite,\n"
        "// added to its URL so a redrawn sprite never comes from a stale cache.\n"
        "export const PIECE_SPRITE_VERSIONS = {\n" + "\n".join(lines) + "\n} as const;\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    for s in SKINS:
        build(s)
    write_versions()
