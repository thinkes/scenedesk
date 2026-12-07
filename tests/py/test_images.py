"""Task 16: colour-to-alpha keying, the background and palette measures, and the no-text check."""
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image, ImageDraw, ImageFont

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
STATS = os.path.join(REPO, "images", "py", "imagestats.py")
NOTEXT = os.path.join(REPO, "images", "py", "notext.py")
PAPER = (240, 232, 216)
INK = ["#efe8da", "#1b1a17", "#3a3833", "#5e5a52", "#8a857a", "#b8312f", "#a5793a", "#4a5a6b"]


def call(script, req):
    out = subprocess.run([sys.executable, "-I", script], input=json.dumps(req).encode(), capture_output=True, check=True)
    return json.loads(out.stdout)


class Images(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp(prefix="图像 ")

    def tearDown(self):
        shutil.rmtree(self.dir)

    def path(self, name):
        return os.path.join(self.dir, name)

    def save(self, arr, name):
        p = self.path(name)
        Image.fromarray(np.clip(np.round(arr), 0, 255).astype(np.uint8)).save(p)
        return p

    def blot(self):
        """A soft ink blot of known alpha over paper; the ink is black in one channel, so its alpha is exact."""
        h, w = 256, 320
        yy, xx = np.mgrid[0:h, 0:w]
        alpha = np.exp(-(((xx - 160) / 60.0) ** 2 + ((yy - 128) / 45.0) ** 2))
        alpha[alpha < 0.01] = 0
        ink = np.array([20.0, 12.0, 0.0])
        bg = np.array(PAPER, dtype=float)
        img = alpha[..., None] * ink + (1 - alpha[..., None]) * bg
        return self.save(img, "blot.png"), alpha, ink

    def test_key_recovers_alpha_and_colour(self):
        src, alpha, ink = self.blot()
        out = self.path("keyed.png")
        r = call(STATS, {"op": "key", "in": src, "out": out, "floor": 0.02})
        self.assertEqual(r["background"], list(PAPER))
        keyed = np.asarray(Image.open(out), dtype=float) / 255.0
        a = keyed[..., 3]
        expected = np.where(alpha < 0.02, 0, alpha)
        clear_of_floor = np.abs(alpha - 0.02) > 0.006  # 8-bit rounding can move a pixel across the floor
        self.assertLessEqual(np.max(np.abs(a - expected)[clear_of_floor]), 2 / 255 + 0.004)
        strong = alpha >= 0.2
        colour_err = np.max(np.abs(keyed[..., :3][strong] - ink / 255.0))
        self.assertLessEqual(colour_err, 3 / 255 + 0.004)
        # composited back over the paper, it is the original picture
        back = keyed[..., :3] * a[..., None] + (1 - a[..., None]) * (np.array(PAPER) / 255.0)
        orig = np.asarray(Image.open(src), dtype=float) / 255.0
        self.assertLessEqual(np.max(np.abs(back - orig)[(alpha >= 0.02) & clear_of_floor]), 2 / 255)

    def test_painted_background_fails_clean_border(self):
        h, w = 200, 300
        x = np.linspace(0, 1, w)[None, :, None]
        y = np.linspace(0, 1, h)[:, None, None]
        img = np.broadcast_to(np.array(PAPER) * (0.6 + 0.4 * x) * (0.8 + 0.2 * y), (h, w, 3))
        r = call(STATS, {"op": "stats", "in": self.save(img, "gradient.png"), "palette": []})
        self.assertLess(r["cleanBorder"], 0.95)
        flat = call(STATS, {"op": "stats", "in": self.blot()[0], "palette": []})
        self.assertGreaterEqual(flat["cleanBorder"], 0.95)

    def test_palette_grey_ink_passes_magenta_fails(self):
        img = Image.new("RGB", (300, 200), PAPER)
        d = ImageDraw.Draw(img)
        for i in range(12):
            d.line([(20 + i * 22, 30), (40 + i * 20, 170)], fill=(70, 68, 62), width=6)
        grey = self.path("grey.png")
        img.save(grey)
        self.assertLessEqual(call(STATS, {"op": "stats", "in": grey, "palette": INK})["paletteP90"], 18)
        img = Image.new("RGB", (300, 200), PAPER)
        ImageDraw.Draw(img).rectangle([0, 0, 300, 120], fill=(230, 0, 200))
        magenta = self.path("magenta.png")
        img.save(magenta)
        self.assertGreater(call(STATS, {"op": "stats", "in": magenta, "palette": INK})["paletteP90"], 18)

    def test_fit_covers_and_crops(self):
        img = Image.new("RGB", (400, 100), PAPER)
        src = self.path("wide.png")
        img.save(src)
        out = self.path("fit.png")
        self.assertEqual(call(STATS, {"op": "fit", "in": src, "out": out, "w": 160, "h": 90}), {"w": 160, "h": 90})
        with Image.open(out) as fitted:
            self.assertEqual(fitted.size, (160, 90))

    def text_image(self, words):
        img = Image.new("RGB", (800, 500), PAPER)
        fonts = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
        font = next((ImageFont.truetype(f, 72) for f in fonts if os.path.exists(f)), ImageFont.load_default())
        ImageDraw.Draw(img).text((80, 200), words, fill=(25, 24, 22), font=font)
        p = self.path("text.png")
        img.save(p)
        return p

    def strokes(self, seed):
        """Soft, curved ink strokes and dabs, like brushwork with no writing in it."""
        rng = random.Random(seed)
        img = Image.new("RGB", (800, 500), PAPER)
        d = ImageDraw.Draw(img)
        for _ in range(7):
            cx, cy = rng.uniform(100, 700), rng.uniform(100, 400)
            r = rng.uniform(40, 120)
            pts = []
            for k in range(40):
                t = k / 39
                pts.append((cx + r * np.cos(t * 2.6 + seed) * (1 + 0.3 * t), cy + 0.6 * r * np.sin(t * 2.6 + seed)))
            for k in range(len(pts) - 1):
                width = int(4 + 18 * np.sin(np.pi * k / (len(pts) - 1)))
                d.line([pts[k], pts[k + 1]], fill=(60, 58, 52), width=width)
        for _ in range(5):
            x, y, r = rng.uniform(80, 720), rng.uniform(80, 420), rng.uniform(20, 60)
            d.ellipse([x - r, y - r * 0.7, x + r, y + r * 0.7], fill=(120, 116, 106))
        p = self.path("strokes.png")
        img.save(p)
        return p

    def test_notext_finds_text_and_ignores_brushwork(self):
        found = call(NOTEXT, {"in": self.text_image("SALE 50%"), "lib": REPO, "minScore": 0.6, "minHeight": 0.012})
        self.assertTrue(found["boxes"])
        clean = call(NOTEXT, {"in": self.strokes(3), "lib": REPO, "minScore": 0.6, "minHeight": 0.012})
        self.assertFalse(clean["boxes"], clean["boxes"])


if __name__ == "__main__":
    unittest.main()
