"""Final checks. Usage: python -I final_checks.py <deck.pptx> <old-deck.json>
1. Every relationship in the package that is External or a hyperlink (any part, not only slides).
2. old-deck.json parses and has the agreed keys.
"""
import json
import re
import sys
import zipfile

z = zipfile.ZipFile(sys.argv[1])
found = []
for name in z.namelist():
    if not name.endswith(".rels"):
        continue
    xml = z.read(name).decode("utf-8")
    for rel in re.findall(r"<Relationship\b[^>]*>", xml):
        if 'TargetMode="External"' in rel or "hyperlink" in rel:
            found.append((name, rel))
print("external or hyperlink relationships in the whole package:", len(found))
for name, rel in found:
    print("  ", name, rel)
texts = sum(len(re.findall(r"https?://", z.read(n).decode("utf-8", "replace")))
            for n in z.namelist() if n.startswith("ppt/slides/slide") or n.startswith("ppt/notesSlides/"))
print("literal http(s):// strings inside slide and notes XML bodies:", texts)

d = json.loads(open(sys.argv[2], encoding="utf-8").read())
print("top-level keys:", list(d))
print("slideSize:", d["slideSize"]["inches"], d["slideSize"]["aspect"])
print("links:", [(l["slide"], l["text"], l["url"], l["status"]) for l in d["links"]])
need = ["n", "kicker", "headline", "sub", "labels", "numbers", "visual", "notes", "caveats", "wordCount", "factDiffs"]
for s in d["slides"]:
    missing = [k for k in need if k not in s]
    print(s["n"], "missing" if missing else "ok", missing, "labels", len(s["labels"]), "caveats", len(s["caveats"]),
          "factDiffs", len(s["factDiffs"]))
    for fd in s["factDiffs"]:
        for k in ("printed", "fact", "factId", "status", "source"):
            assert k in fd, (s["n"], k)
print("caveats total:", sum(len(s["caveats"]) for s in d["slides"]))
