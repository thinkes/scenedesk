"""Font facts and subsets, with fontTools. JSON in on stdin, JSON out on stdout.

  {"op": "cmap", "font": path}                          -> {"codepoints": [int, ...]}
  {"op": "subset", "font": path, "out": path, "codepoints": [int, ...]}
                                                        -> {"out": path, "codepoints": int, "missing": [int, ...]}
"""
import json
import sys

from fontTools import subset
from fontTools.ttLib import TTFont


def cmap(font_path):
    font = TTFont(font_path, lazy=True)
    try:
        return sorted(font.getBestCmap().keys())
    finally:
        font.close()


def make_subset(font_path, out_path, codepoints):
    have = set(cmap(font_path))
    keep = sorted(c for c in set(codepoints) if c in have)
    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.notdef_outline = True
    options.glyph_names = False
    options.hinting = False
    options.drop_tables += ["DSIG"]
    font = TTFont(font_path)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=keep)
    subsetter.subset(font)
    font.save(out_path)
    font.close()
    return {"out": out_path, "codepoints": len(keep), "missing": sorted(set(codepoints) - have)}


def main():
    req = json.load(sys.stdin)
    op = req.get("op")
    if op == "cmap":
        out = {"codepoints": cmap(req["font"])}
    elif op == "subset":
        out = make_subset(req["font"], req["out"], req["codepoints"])
    else:
        raise SystemExit(f"unknown op {op!r}")
    json.dump(out, sys.stdout)


if __name__ == "__main__":
    main()
