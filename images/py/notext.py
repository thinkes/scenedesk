"""Find text in a picture, offline. JSON in on stdin, JSON out on stdout.

  {"in", "lib", "minScore": 0.6, "minHeight": 0.012} -> {"boxes": [{"text", "score", "box": [x, y, w, h]}]}

The picture is composited over white and read with RapidOCR, its three models loaded from <lib>/models/ocr
by explicit path so nothing is ever downloaded. A box counts when its score reaches minScore and its height
reaches minHeight of the picture's height; brushwork that reads as one stray character at low confidence does
not.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

os.environ.setdefault("HF_HUB_OFFLINE", "1")


def main():
    req = json.load(sys.stdin)
    from rapidocr import RapidOCR

    models = os.path.join(req["lib"], "models", "ocr")
    engine = RapidOCR(params={
        "Det.model_path": os.path.join(models, "PP-OCRv6_det_small.onnx"),
        "Cls.model_path": os.path.join(models, "ch_ppocr_mobile_v2.0_cls_mobile.onnx"),
        "Rec.model_path": os.path.join(models, "PP-OCRv6_rec_small.onnx"),
        "Global.log_level": "error",
    })
    img = Image.open(req["in"])
    img.load()
    img = img.convert("RGBA")
    white = Image.new("RGBA", img.size, (255, 255, 255, 255))
    flat = np.asarray(Image.alpha_composite(white, img).convert("RGB"))
    result = engine(flat)
    min_score = float(req.get("minScore", 0.6))
    min_h = float(req.get("minHeight", 0.012)) * img.height
    boxes = []
    if result.boxes is not None:
        for quad, text, score in zip(result.boxes.tolist(), result.txts, result.scores):
            xs = [p[0] for p in quad]
            ys = [p[1] for p in quad]
            x, y, w, h = min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)
            if float(score) >= min_score and h >= min_h and str(text).strip():
                boxes.append({"text": str(text), "score": round(float(score), 3), "box": [round(x), round(y), round(w), round(h)]})
    json.dump({"boxes": boxes}, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
