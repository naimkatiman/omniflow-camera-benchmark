"""Dump a .pptx to a raw inventory JSON: slide size, theme, every shape with geometry, fills, text runs,
hyperlinks, speaker notes, and the embedded media (saved out).

Usage: python -I inventory.py <deck.pptx> <out_json> <media_dir>
Reads the zip in memory only; never writes to the deck.
"""
import hashlib
import json
import posixpath
import re
import sys
import zipfile
from pathlib import Path

from lxml import etree

NS = {
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
    "cp": "http://schemas.openxmlformats.org/package/2006/metadata/core-properties",
    "dc": "http://purl.org/dc/elements/1.1/",
    "dcterms": "http://purl.org/dc/terms/",
    "ep": "http://schemas.openxmlformats.org/officeDocument/2006/extended-properties",
}
EMU_PER_PX = None  # set from slide width so that the slide is 1920 px wide


def q(tag):
    prefix, name = tag.split(":")
    return "{%s}%s" % (NS[prefix], name)


def rels_for(z, part):
    d, f = posixpath.split(part)
    path = posixpath.join(d, "_rels", f + ".rels")
    out = {}
    if path not in z.namelist():
        return out
    root = etree.fromstring(z.read(path))
    for r in root.findall("rel:Relationship", NS):
        target = r.get("Target")
        mode = r.get("TargetMode", "Internal")
        if mode == "Internal":
            target = posixpath.normpath(posixpath.join(d, target)) if not target.startswith("/") else target.lstrip("/")
        out[r.get("Id")] = {"type": r.get("Type").rsplit("/", 1)[-1], "target": target, "mode": mode}
    return out


def colour(node):
    """First colour child of a fill-ish node -> string."""
    if node is None:
        return None
    for child in node:
        tag = etree.QName(child).localname
        if tag == "srgbClr":
            extra = "".join(
                " %s=%s" % (etree.QName(m).localname, m.get("val")) for m in child
            )
            return "#" + child.get("val").upper() + extra
        if tag == "schemeClr":
            extra = "".join(
                " %s=%s" % (etree.QName(m).localname, m.get("val")) for m in child
            )
            return "scheme:" + child.get("val") + extra
        if tag == "sysClr":
            return "sys:" + child.get("val") + "/" + (child.get("lastClr") or "")
    return None


def fill_of(sppr):
    if sppr is None:
        return None
    if sppr.find("a:noFill", NS) is not None:
        return "none"
    solid = sppr.find("a:solidFill", NS)
    if solid is not None:
        return colour(solid)
    grad = sppr.find("a:gradFill", NS)
    if grad is not None:
        stops = [
            "%s@%s" % (colour(gs), gs.get("pos")) for gs in grad.findall("a:gsLst/a:gs", NS)
        ]
        return "gradient(" + ", ".join(stops) + ")"
    if sppr.find("a:blipFill", NS) is not None:
        return "picture"
    return None


def line_of(sppr):
    if sppr is None:
        return None
    ln = sppr.find("a:ln", NS)
    if ln is None:
        return None
    if ln.find("a:noFill", NS) is not None:
        return "none"
    solid = ln.find("a:solidFill", NS)
    w = ln.get("w")
    c = colour(solid) if solid is not None else None
    dash = ln.find("a:prstDash", NS)
    return {"colour": c, "width_pt": round(int(w) / 12700, 2) if w else None,
            "dash": dash.get("val") if dash is not None else None}


def px(v):
    return round(int(v) / EMU_PER_PX, 1)


def geometry(sp, offset=(0, 0, 1.0, 1.0)):
    xfrm = sp.find(".//a:xfrm", NS)
    if xfrm is None:
        return None
    off, ext = xfrm.find("a:off", NS), xfrm.find("a:ext", NS)
    if off is None or ext is None:
        return None
    g = {"x": px(off.get("x")), "y": px(off.get("y")), "w": px(ext.get("cx")), "h": px(ext.get("cy"))}
    if xfrm.get("rot"):
        g["rot_deg"] = round(int(xfrm.get("rot")) / 60000, 1)
    return g


def text_of(sp, rels):
    body = sp.find("p:txBody", NS)
    if body is None:
        return None, []
    bodypr = body.find("a:bodyPr", NS)
    paras, links = [], []
    for para in body.findall("a:p", NS):
        ppr = para.find("a:pPr", NS)
        # This deck carries its type styling in a:pPr/a:defRPr (python-pptx paragraph.font), not on runs.
        pdef = {}
        dpr = ppr.find("a:defRPr", NS) if ppr is not None else None
        if dpr is not None:
            if dpr.get("sz"):
                pdef["size_pt"] = int(dpr.get("sz")) / 100
            if dpr.get("b") not in (None, "0"):
                pdef["b"] = dpr.get("b")
            if dpr.get("i") not in (None, "0"):
                pdef["i"] = dpr.get("i")
            c = colour(dpr.find("a:solidFill", NS))
            if c:
                pdef["colour"] = c
            latin = dpr.find("a:latin", NS)
            if latin is not None:
                pdef["font"] = latin.get("typeface")
        runs = []
        for node in para:
            tag = etree.QName(node).localname
            if tag == "br":
                runs.append({"text": "\n"})
                continue
            if tag not in ("r", "fld"):
                continue
            t = node.find("a:t", NS)
            rpr = node.find("a:rPr", NS)
            run = {"text": t.text if t is not None and t.text else ""}
            run.update(pdef)
            if rpr is not None:
                if rpr.get("sz"):
                    run["size_pt"] = int(rpr.get("sz")) / 100
                for attr in ("b", "i", "u", "cap", "spc"):
                    if rpr.get(attr) not in (None, "0", "none"):
                        run[attr] = rpr.get(attr)
                c = colour(rpr.find("a:solidFill", NS))
                if c:
                    run["colour"] = c
                latin = rpr.find("a:latin", NS)
                if latin is not None:
                    run["font"] = latin.get("typeface")
                h = rpr.find("a:hlinkClick", NS)
                if h is not None:
                    rid = h.get(q("r:id"))
                    target = rels.get(rid, {})
                    link = {"text": run["text"], "rId": rid, "url": target.get("target"),
                            "mode": target.get("mode"), "action": h.get("action"), "tooltip": h.get("tooltip")}
                    run["link"] = link["url"]
                    links.append(link)
            runs.append(run)
        text = "".join(r["text"] for r in runs)
        entry = {"text": text, "runs": runs}
        if pdef:
            entry["style"] = pdef
            entry["style_carrier"] = "a:pPr/a:defRPr"
        if ppr is not None and ppr.get("algn"):
            entry["align"] = ppr.get("algn")
        paras.append(entry)
    info = {"paragraphs": paras}
    if bodypr is not None:
        for attr in ("anchor", "wrap", "lIns", "tIns", "rIns", "bIns"):
            if bodypr.get(attr) is not None:
                info[attr] = bodypr.get(attr)
        for fit in ("normAutofit", "spAutoFit", "noAutofit"):
            if bodypr.find("a:" + fit, NS) is not None:
                info["autofit"] = fit
    return info, links


def walk(tree, rels, out, links, depth=0):
    for sp in tree:
        tag = etree.QName(sp).localname
        if tag not in ("sp", "pic", "grpSp", "cxnSp", "graphicFrame"):
            continue
        cnv = sp.find(".//p:cNvPr", NS)
        entry = {"kind": tag, "id": cnv.get("id") if cnv is not None else None,
                 "name": cnv.get("name") if cnv is not None else None, "depth": depth}
        if cnv is not None and cnv.get("descr"):
            entry["alt"] = cnv.get("descr")
        if cnv is not None:
            h = cnv.find("a:hlinkClick", NS)
            if h is not None:
                rid = h.get(q("r:id"))
                target = rels.get(rid, {})
                link = {"text": None, "shape": cnv.get("name"), "rId": rid, "url": target.get("target"),
                        "mode": target.get("mode"), "action": h.get("action"), "tooltip": h.get("tooltip")}
                entry["shape_link"] = link["url"]
                links.append(link)
        if tag == "grpSp":
            entry["geometry"] = geometry(sp.find("p:grpSpPr", NS)) if sp.find("p:grpSpPr", NS) is not None else None
            out.append(entry)
            walk(sp, rels, out, links, depth + 1)
            continue
        sppr = sp.find("p:spPr", NS)
        entry["geometry"] = geometry(sppr) if sppr is not None else None
        if sppr is not None:
            prst = sppr.find("a:prstGeom", NS)
            if prst is not None:
                entry["shape"] = prst.get("prst")
                av = {gd.get("name"): gd.get("fmla") for gd in prst.findall("a:avLst/a:gd", NS)}
                if av:
                    entry["adjust"] = av
            elif sppr.find("a:custGeom", NS) is not None:
                entry["shape"] = "custom"
            entry["fill"] = fill_of(sppr)
            entry["line"] = line_of(sppr)
            if sppr.find("a:effectLst", NS) is not None and len(sppr.find("a:effectLst", NS)):
                entry["effects"] = [etree.QName(e).localname for e in sppr.find("a:effectLst", NS)]
        if tag == "pic":
            blip = sp.find(".//a:blip", NS)
            if blip is not None:
                rid = blip.get(q("r:embed"))
                entry["image"] = rels.get(rid, {}).get("target")
            crop = sp.find(".//a:srcRect", NS)
            if crop is not None:
                entry["crop"] = dict(crop.attrib)
        info, tlinks = text_of(sp, rels)
        if info is not None:
            entry["text"] = "\n".join(p["text"] for p in info["paragraphs"])
            entry["text_detail"] = info
            for link in tlinks:
                link["shape"] = entry["name"]
            links.extend(tlinks)
        out.append(entry)


def main():
    global EMU_PER_PX
    deck, out_json, media_dir = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    media_dir.mkdir(parents=True, exist_ok=True)
    z = zipfile.ZipFile(deck)
    names = z.namelist()
    inv = {"file": str(deck), "bytes": deck.stat().st_size,
           "sha256": hashlib.sha256(deck.read_bytes()).hexdigest(), "parts": len(names)}

    pres = etree.fromstring(z.read("ppt/presentation.xml"))
    sz = pres.find("p:sldSz", NS)
    cx, cy = int(sz.get("cx")), int(sz.get("cy"))
    EMU_PER_PX = cx / 1920
    inv["slideSize"] = {"emu": [cx, cy], "inches": [round(cx / 914400, 3), round(cy / 914400, 3)],
                        "points": [cx / 12700, cy / 12700], "aspect": round(cx / cy, 4),
                        "px_at_1920": [1920, round(cy / EMU_PER_PX, 1)], "type": sz.get("type")}
    nsz = pres.find("p:notesSz", NS)
    if nsz is not None:
        inv["notesSize_emu"] = [int(nsz.get("cx")), int(nsz.get("cy"))]

    # core / app properties
    props = {}
    if "docProps/core.xml" in names:
        core = etree.fromstring(z.read("docProps/core.xml"))
        for child in core:
            props[etree.QName(child).localname] = child.text
    if "docProps/app.xml" in names:
        app = etree.fromstring(z.read("docProps/app.xml"))
        for child in app:
            if child.text and child.text.strip():
                props["app_" + etree.QName(child).localname] = child.text
    inv["properties"] = props

    # themes
    themes = []
    for name in sorted(n for n in names if re.fullmatch(r"ppt/theme/theme\d+\.xml", n)):
        t = etree.fromstring(z.read(name))
        scheme = t.find("a:themeElements/a:clrScheme", NS)
        fonts = t.find("a:themeElements/a:fontScheme", NS)
        entry = {"part": name, "name": t.get("name"),
                 "colourScheme": scheme.get("name") if scheme is not None else None, "colours": {}}
        if scheme is not None:
            for c in scheme:
                entry["colours"][etree.QName(c).localname] = colour(c)
        if fonts is not None:
            entry["fontScheme"] = fonts.get("name")
            entry["majorFont"] = fonts.find("a:majorFont/a:latin", NS).get("typeface")
            entry["minorFont"] = fonts.find("a:minorFont/a:latin", NS).get("typeface")
        themes.append(entry)
    inv["themes"] = themes

    # embedded fonts?
    inv["embeddedFonts"] = [n for n in names if n.startswith("ppt/fonts/")]

    # slide order
    pres_rels = rels_for(z, "ppt/presentation.xml")
    order = [pres_rels[s.get(q("r:id"))]["target"] for s in pres.findall("p:sldIdLst/p:sldId", NS)]
    inv["masters"] = [v["target"] for v in pres_rels.values() if v["type"] == "slideMaster"]

    # media, saved out
    media = []
    for name in sorted(n for n in names if n.startswith("ppt/media/")):
        data = z.read(name)
        safe = re.sub(r"[^A-Za-z0-9._-]", "_", posixpath.basename(name))
        (media_dir / safe).write_bytes(data)
        media.append({"part": name, "saved": str(media_dir / safe), "bytes": len(data),
                      "sha256": hashlib.sha256(data).hexdigest()})
    inv["media"] = media

    slides, fonts_used, sizes_used, colours_used = [], {}, {}, {}
    for n, part in enumerate(order, 1):
        rels = rels_for(z, part)
        root = etree.fromstring(z.read(part))
        shapes, links = [], []
        walk(root.find("p:cSld/p:spTree", NS), rels, shapes, links)
        bg = root.find("p:cSld/p:bg", NS)
        bgfill = None
        if bg is not None:
            bgpr = bg.find("p:bgPr", NS)
            bgfill = fill_of(bgpr) if bgpr is not None else "bgRef"
        layout = next((v["target"] for v in rels.values() if v["type"] == "slideLayout"), None)
        notes_part = next((v["target"] for v in rels.values() if v["type"] == "notesSlide"), None)
        notes = None
        if notes_part:
            nroot = etree.fromstring(z.read(notes_part))
            chunks = []
            for sp in nroot.findall(".//p:sp", NS):
                ph = sp.find("p:nvSpPr/p:nvPr/p:ph", NS)
                if ph is not None and ph.get("type") == "body":
                    for para in sp.findall("p:txBody/a:p", NS):
                        chunks.append("".join(t.text or "" for t in para.findall(".//a:t", NS)))
            notes = "\n".join(chunks)
        transition = root.find("p:transition", NS)
        timing = root.find("p:timing", NS)
        for s in shapes:
            for para in (s.get("text_detail") or {}).get("paragraphs", []):
                for run in para["runs"]:
                    if not run["text"].strip():
                        continue
                    words = len(run["text"].split())
                    fonts_used[run.get("font", "(inherit)")] = fonts_used.get(run.get("font", "(inherit)"), 0) + words
                    sizes_used[str(run.get("size_pt", "(inherit)"))] = sizes_used.get(str(run.get("size_pt", "(inherit)")), 0) + words
                    colours_used[run.get("colour", "(inherit)")] = colours_used.get(run.get("colour", "(inherit)"), 0) + words
            if s.get("fill") and s["fill"] not in ("none", "picture"):
                key = "fill " + s["fill"]
                colours_used[key] = colours_used.get(key, 0) + 1
        slides.append({"n": n, "part": part, "layout": layout, "background": bgfill,
                       "rels": rels, "links": links, "notes": notes, "notes_part": notes_part,
                       "transition": etree.QName(transition[0]).localname if transition is not None and len(transition) else (None if transition is None else "default"),
                       "has_animation": timing is not None and len(timing) > 0,
                       "shape_count": len(shapes), "shapes": shapes})
    inv["slides"] = slides
    inv["fontsUsed_words"] = fonts_used
    inv["sizesUsed_words"] = dict(sorted(sizes_used.items(), key=lambda kv: -kv[1]))
    inv["coloursUsed"] = dict(sorted(colours_used.items(), key=lambda kv: -kv[1]))
    out_json.write_text(json.dumps(inv, indent=1, ensure_ascii=False), encoding="utf-8")

    # console summary
    print("slide size", inv["slideSize"])
    print("properties", props)
    for t in themes:
        print("theme", t)
    print("embedded fonts", inv["embeddedFonts"])
    print("media", [(m["part"], m["bytes"]) for m in media])
    print("fonts used (words)", fonts_used)
    print("sizes used (words)", inv["sizesUsed_words"])
    print("colours used", inv["coloursUsed"])
    for s in slides:
        print("--- slide", s["n"], s["part"], "layout", s["layout"], "bg", s["background"], "shapes", s["shape_count"],
              "transition", s["transition"], "anim", s["has_animation"])
        for k, v in s["rels"].items():
            print("   rel", k, v)
        for link in s["links"]:
            print("   LINK", link)


if __name__ == "__main__":
    main()
