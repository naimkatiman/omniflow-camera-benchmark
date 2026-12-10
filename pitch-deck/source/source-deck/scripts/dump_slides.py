"""Readable per-slide dump from inventory-raw.json: text boxes in reading order with geometry and type style,
a tally of the non-text shapes, pictures, and PNG sizes of renders / media / proof screenshots.

Usage: python -I dump_slides.py <inventory-raw.json> <render_dir> <media_dir> <proof_dir>
"""
import hashlib
import json
import struct
import sys
from collections import Counter
from pathlib import Path


def png_size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">II", head[16:24])


def main():
    inv = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    for s in inv["slides"]:
        print("=" * 100)
        print("SLIDE", s["n"], "bg", s["background"], "shapes", s["shape_count"])
        texts = [sh for sh in s["shapes"] if (sh.get("text") or "").strip()]
        others = [sh for sh in s["shapes"] if not (sh.get("text") or "").strip()]
        for sh in sorted(texts, key=lambda x: (x["geometry"]["y"], x["geometry"]["x"])):
            g = sh["geometry"]
            style = {}
            for para in sh["text_detail"]["paragraphs"]:
                if para.get("style"):
                    style = para["style"]
                    break
            fill = sh.get("fill")
            print("  T [%6.0f,%6.0f %5.0fx%4.0f] %4spt %s %-8s fill=%-8s %s | %r" % (
                g["x"], g["y"], g["w"], g["h"], style.get("size_pt"), "B" if style.get("b") else " ",
                style.get("colour"), fill, sh["name"], sh["text"]))
        tally = Counter()
        for sh in others:
            g = sh.get("geometry") or {}
            key = (sh["kind"], sh.get("shape"), sh.get("fill"),
                   json.dumps(sh.get("line"), sort_keys=True) if sh.get("line") else None,
                   round(g.get("w", 0)), round(g.get("h", 0)))
            tally[key] += 1
        for key, n in sorted(tally.items(), key=lambda kv: (-kv[1], str(kv[0]))):
            print("  S x%-3d %s" % (n, key))
        for sh in others:
            g = sh.get("geometry") or {}
            if sh["kind"] == "pic" or (g.get("w", 0) > 250 and g.get("h", 0) > 100):
                print("  BIG", sh["kind"], sh.get("shape"), sh.get("name"), g, "fill", sh.get("fill"),
                      "line", sh.get("line"), "adjust", sh.get("adjust"), "effects", sh.get("effects"),
                      "image", sh.get("image"), "crop", sh.get("crop"), "alt", sh.get("alt"))
    print("=" * 100)
    for label, folder in (("render", sys.argv[2]), ("media", sys.argv[3]), ("proof", sys.argv[4])):
        for p in sorted(Path(folder).glob("*")):
            if p.suffix.lower() == ".png":
                h = hashlib.sha256(p.read_bytes()).hexdigest()
                print(label, p.name, png_size(p), p.stat().st_size, h[:16])


if __name__ == "__main__":
    main()
