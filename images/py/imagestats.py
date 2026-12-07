"""Image measurements for the art department. JSON in on stdin, JSON out on stdout.

  key    {"op": "key", "in", "out", "floor": 0.02}
         -> {"background": [r, g, b], "cleanBorder"}
         Colour-to-alpha against the picture's own background (the per-channel median of its outer 4 % border):
         each pixel's alpha is how far it is from the background towards black or white, the largest of
         (B - c) / B where c < B and (c - B) / (1 - B) where c > B over its channels; its colour is recovered as
         B + (c - B) / alpha. Alpha under the floor becomes 0. The result is RGBA with straight alpha.
  stats  {"op": "stats", "in", "palette": [hex], "alphaMin": 0.5}
         -> {"cleanBorder", "paletteP90", "transparentShare", "background"}
         cleanBorder: the share of border pixels within dE76 6 of the background. paletteP90: over pixels with
         alpha >= alphaMin, the 90th percentile of the dE76 to the nearest palette colour.
  size   {"op": "size", "in"} -> {"w", "h"}
  fit    {"op": "fit", "in", "out", "w", "h", "background": hex | null}
         -> {"w", "h"}   cover-fit and centre-crop to exactly w x h (for found pictures and stills)
"""
import json
import sys

import numpy as np
from PIL import Image

BORDER = 0.04


def load_rgba(path):
    img = Image.open(path)
    img.load()
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGBA" if "A" in img.getbands() or img.mode == "P" else "RGB")
    arr = np.asarray(img, dtype=np.float64) / 255.0
    if arr.shape[2] == 3:
        arr = np.concatenate([arr, np.ones(arr.shape[:2] + (1,))], axis=2)
    return arr


def border_mask(h, w):
    by = max(1, int(round(h * BORDER)))
    bx = max(1, int(round(w * BORDER)))
    mask = np.zeros((h, w), dtype=bool)
    mask[:by, :] = True
    mask[-by:, :] = True
    mask[:, :bx] = True
    mask[:, -bx:] = True
    return mask


def srgb_to_lab(rgb):
    """rgb: (..., 3) in 0..1 sRGB -> Lab (D65)."""
    c = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    m = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
    xyz = c @ m.T
    xyz = xyz / np.array([0.95047, 1.0, 1.08883])
    e = 216 / 24389
    k = 24389 / 27
    f = np.where(xyz > e, np.cbrt(xyz), (k * xyz + 16) / 116)
    lab = np.empty_like(f)
    lab[..., 0] = 116 * f[..., 1] - 16
    lab[..., 1] = 500 * (f[..., 0] - f[..., 1])
    lab[..., 2] = 200 * (f[..., 1] - f[..., 2])
    return lab


def hex_rgb(h):
    h = h.lstrip("#")
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)])


def background_of(arr):
    h, w = arr.shape[:2]
    mask = border_mask(h, w)
    return np.median(arr[..., :3][mask], axis=0), mask


def clean_border(arr, bg, mask):
    lab = srgb_to_lab(arr[..., :3][mask])
    d = np.linalg.norm(lab - srgb_to_lab(bg[None, :])[0], axis=1)
    return float(np.mean(d <= 6.0))


def key(req):
    arr = load_rgba(req["in"])
    floor = float(req.get("floor", 0.02))
    bg, mask = background_of(arr)
    rgb = arr[..., :3]
    eps = 1e-6
    below = np.where(rgb < bg, (bg - rgb) / np.maximum(bg, eps), 0.0)
    above = np.where(rgb > bg, (rgb - bg) / np.maximum(1.0 - bg, eps), 0.0)
    alpha = np.clip(np.max(np.maximum(below, above), axis=2), 0.0, 1.0)
    alpha = alpha * arr[..., 3]
    safe = np.maximum(alpha, eps)[..., None]
    colour = np.clip(bg + (rgb - bg) / safe, 0.0, 1.0)
    alpha = np.where(alpha < floor, 0.0, alpha)
    colour = np.where(alpha[..., None] > 0, colour, bg)
    out = np.concatenate([colour, alpha[..., None]], axis=2)
    Image.fromarray(np.round(out * 255).astype(np.uint8), "RGBA").save(req["out"], optimize=False)
    return {"background": [int(round(v * 255)) for v in bg], "cleanBorder": clean_border(arr, bg, mask)}


def stats(req):
    arr = load_rgba(req["in"])
    alpha_min = float(req.get("alphaMin", 0.5))
    bg, mask = background_of(arr)
    result = {"background": [int(round(v * 255)) for v in bg], "cleanBorder": clean_border(arr, bg, mask)}
    alpha = arr[..., 3]
    result["transparentShare"] = float(np.mean(alpha < 0.02))
    palette = req.get("palette") or []
    if palette:
        visible = arr[..., :3][alpha >= alpha_min]
        if visible.shape[0] == 0:
            result["paletteP90"] = 0.0
        else:
            if visible.shape[0] > 400000:
                step = int(np.ceil(visible.shape[0] / 400000))
                visible = visible[::step]
            lab = srgb_to_lab(visible)
            pal = srgb_to_lab(np.array([hex_rgb(h) for h in palette]))
            nearest = np.min(np.linalg.norm(lab[:, None, :] - pal[None, :, :], axis=2), axis=1)
            result["paletteP90"] = float(np.percentile(nearest, 90))
    return result


def fit(req):
    img = Image.open(req["in"])
    img.load()
    img = img.convert("RGBA")
    w, h = int(req["w"]), int(req["h"])
    scale = max(w / img.width, h / img.height)
    size = (max(w, int(round(img.width * scale))), max(h, int(round(img.height * scale))))
    img = img.resize(size, Image.LANCZOS)
    left = (img.width - w) // 2
    top = (img.height - h) // 2
    img = img.crop((left, top, left + w, top + h))
    if req.get("background"):
        bg = Image.new("RGBA", img.size, tuple(int(round(v * 255)) for v in hex_rgb(req["background"])) + (255,))
        img = Image.alpha_composite(bg, img).convert("RGB")
    img.save(req["out"])
    return {"w": w, "h": h}


def size(req):
    with Image.open(req["in"]) as img:
        return {"w": img.width, "h": img.height}


def main():
    req = json.load(sys.stdin)
    ops = {"key": key, "stats": stats, "fit": fit, "size": size}
    if req.get("op") not in ops:
        raise SystemExit(f"unknown op {req.get('op')!r}")
    json.dump(ops[req["op"]](req), sys.stdout)


if __name__ == "__main__":
    main()
