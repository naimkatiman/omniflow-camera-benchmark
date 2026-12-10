# Contact sheets and pixel checks for the motion pieces. Called by verify.mjs:
#   python -I sheet.py <plan.json> <verify-dir>
# Writes, per piece, <id>/sheet.png (rows = frames; left: EffectCraft render over white, right: what ships
# (lottie-web or decoded WebM) over paper #F4F5F7) and <id>/last_white.png, <id>/last_paper.png at full size.
# Also lastframes_white.png / lastframes_paper.png for all pieces, and checks.json:
#   ship_vs_ec   mean / p99 absolute difference (0-255) between the shipped frame and EffectCraft's, over white
#   magenta      WebM in Chrome over magenta: where EffectCraft alpha is 0, the worst distance from pure magenta
#   palette      share of fully opaque pixels that are not within 10 levels of an identity colour
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageStat

plan = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
ver = Path(sys.argv[2])
WHITE = (255, 255, 255, 255)
PAPER = (0xF4, 0xF5, 0xF7, 255)
PALETTE = ["F4F5F7", "FBFBFC", "E9EBEE", "14171C", "5B6472", "9AA2AE", "DDE1E6", "FFFFFF", "2F5BEA", "E8EDFD",
           "1E9E6A", "F2A900", "F26A1B", "E5352B", "8A93A0", "D9A441", "6B1329", "1F6F5C"]
PAL = [tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for h in PALETTE]


def over(img, bg):
    base = Image.new("RGBA", img.size, bg)
    base.alpha_composite(img.convert("RGBA"))
    return base


def diff_stats(a, b):
    d = ImageChops.difference(a.convert("RGB"), b.convert("RGB")).convert("L")
    hist = d.histogram()
    total = sum(hist)
    acc = 0
    p99 = 0
    for v, c in enumerate(hist):
        acc += c
        if acc >= total * 0.99:
            p99 = v
            break
    return {"mean": round(ImageStat.Stat(d).mean[0], 3), "p99": p99, "max": d.getextrema()[1]}


def palette_check(img):
    a = np.asarray(img.convert("RGBA")).astype(np.int16)
    op = a[..., 3] == 255
    rgb = a[..., :3][op]
    pal = np.array(PAL, dtype=np.int16)
    d = np.abs(rgb[:, None, :] - pal[None, :, :]).max(axis=2).min(axis=1)
    off = d > 10
    worst = (0, None)
    if off.any():
        i = int(d.argmax())
        worst = (int(d[i]), tuple(int(v) for v in rgb[i]))
    return {"opaque": int(op.sum()), "offPalette": int(off.sum()), "share": round(float(off.sum()) / max(int(op.sum()), 1), 5), "worst": worst}


def magenta_check(chrome_png, ec_png):
    cm = np.asarray(Image.open(chrome_png).convert("RGB")).astype(np.int16)
    ref = np.asarray(Image.open(ec_png).convert("RGBA"))
    if cm.shape[:2] != ref.shape[:2]:
        return {"error": f"size {cm.shape} vs {ref.shape}"}
    t = ref[..., 3] == 0
    px = cm[t]
    d = np.maximum.reduce([255 - px[:, 0], px[:, 1], 255 - px[:, 2]])
    return {"transparentPixels": int(t.sum()), "worst": int(d.max()), "over6": int((d > 6).sum())}


checks = {}
lasts = []
for pid, p in plan.items():
    d = Path(p["dir"])
    w, h = p["width"], p["height"]
    scale = min(1.0, 860 / w)
    tw, th = int(w * scale), int(h * scale)
    rows = []
    stats = []
    for f in p["frames"]:
        ec = Image.open(d / f"ec_f{f:03d}.png").convert("RGBA")
        ship_path = d / (f"lw_f{f:03d}.png" if p["kind"] == "lottie" else f"wb_f{f:03d}.png")
        ship = Image.open(ship_path).convert("RGBA")
        stats.append({"frame": f, **diff_stats(over(ec, WHITE), over(ship, WHITE))})
        rows.append((f, over(ec, WHITE).resize((tw, th), Image.LANCZOS), over(ship, PAPER).resize((tw, th), Image.LANCZOS)))
    label_h = 22
    sheet = Image.new("RGBA", (tw * 2 + 30, (th + label_h + 8) * len(rows)), (200, 204, 210, 255))
    dr = ImageDraw.Draw(sheet)
    for i, (f, a, b) in enumerate(rows):
        y = i * (th + label_h + 8)
        dr.text((6, y + 4), f"{pid} frame {f}   left: EffectCraft over white   right: shipped ({p['kind']}) over paper", fill=(20, 23, 28, 255))
        sheet.alpha_composite(a, (10, y + label_h))
        sheet.alpha_composite(b, (20 + tw, y + label_h))
    sheet.convert("RGB").save(d / "sheet.png")

    last_ec = Image.open(d / f"ec_f{p['lastFrame']:03d}.png").convert("RGBA")
    over(last_ec, WHITE).convert("RGB").save(d / "last_white.png")
    over(last_ec, PAPER).convert("RGB").save(d / "last_paper.png")
    lasts.append((pid, last_ec))

    c = {"ship_vs_ec": stats, "palette_last": palette_check(last_ec)}
    if p["kind"] == "webm":
        c["magenta_ended"] = magenta_check(d / "cm_ended.png", d / f"ec_f{p['lastFrame']:03d}.png")
        for f in (0, p["lastFrame"] // 2):
            cm = d / f"cm_seek_f{f:03d}.png"
            if cm.exists():
                c[f"magenta_seek_f{f}"] = magenta_check(cm, d / f"ec_f{f:03d}.png")
        poster = d / "poster.png"
        if poster.exists():
            pa = np.asarray(Image.open(poster).convert("RGBA")).astype(np.int16)
            la = np.asarray(last_ec).astype(np.int16)
            c["poster_vs_last"] = {"size": list(Image.open(poster).size), "mode": Image.open(poster).mode, "maxDiff": int(np.abs(pa - la).max()) if pa.shape == la.shape else "shape mismatch"}
    checks[pid] = c

# all last frames, over white and over paper
for name, bg in (("white", WHITE), ("paper", PAPER)):
    scale = 0.5
    tiles = [(pid, over(img, bg)) for pid, img in lasts]
    W = 860
    H = sum(int(t.height * min(scale, W / t.width)) + 30 for _, t in tiles)
    out = Image.new("RGBA", (W + 20, H + 10), (190, 194, 200, 255))
    dr = ImageDraw.Draw(out)
    y = 6
    for pid, t in tiles:
        s = min(scale, W / t.width)
        r = t.resize((int(t.width * s), int(t.height * s)), Image.LANCZOS)
        dr.text((10, y), f"{pid} last frame over {name}", fill=(20, 23, 28, 255))
        out.alpha_composite(r, (10, y + 18))
        y += r.height + 30
    out.convert("RGB").save(ver / f"lastframes_{name}.png")

(ver / "checks.json").write_text(json.dumps(checks, indent=1), encoding="utf-8")
for pid, c in checks.items():
    worst = max(s["p99"] for s in c["ship_vs_ec"])
    mean = max(s["mean"] for s in c["ship_vs_ec"])
    extra = ""
    if "magenta_ended" in c:
        extra = " magenta(ended) worst=%s over6=%s" % (c["magenta_ended"].get("worst"), c["magenta_ended"].get("over6"))
    if "poster_vs_last" in c:
        extra += " poster=" + str(c["poster_vs_last"])
    print(f"{pid}: ship-vs-EC mean<= {mean} p99<= {worst}; off-palette opaque share {c['palette_last']['share']} worst {c['palette_last']['worst']}{extra}")
