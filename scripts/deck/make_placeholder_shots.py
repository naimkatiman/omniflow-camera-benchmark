"""Fills scripts/deck/shots/ with the first set of pictures and writes shots/manifest.json.

Every picture is a plain copy or a plain rectangular crop of a source file. Nothing is retouched, resized,
recoloured or re-encoded lossily: a crop is `Image.crop(box)` saved as PNG. The manifest records the source,
the crop box in source pixels and the SHA-256 of the result, so the build can tell a placeholder from a final
capture that replaced it.

Run from anywhere:
    python -I scripts/deck/make_placeholder_shots.py [--force]

Without --force a shot that already exists and no longer matches its placeholder hash is left alone, because
that means the lead has already dropped a final capture in.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
SHOTS = HERE / "shots"
STILLS = REPO / "cook" / "stills" / "r03"
SITES_BEFORE = REPO / ".tmp" / "scratch" / "sites-before"
PROOF = Path("C:/Users/thinkpad/Desktop/OmniFlow Hackathon Proof 2026-12-08")

# name -> (source file, crop box in source pixels or None for the whole frame)
PLAN: dict[str, tuple[Path, tuple[int, int, int, int] | None]] = {
    # Product stills, real engine, 1920 x 1080.
    "01-title-store.png": (STILLS / "S01.png", None),
    "02-journey.png": (STILLS / "S01.png", (0, 90, 1500, 934)),
    "03-entrance.png": (STILLS / "S08.png", None),
    "04-sale-floor.png": (STILLS / "S03.png", None),
    "05-fitting-rooms.png": (STILLS / "S04.png", None),
    "06-checkout.png": (STILLS / "S02.png", None),
    "07-staff-task.png": (STILLS / "S05.png", None),
    "08-link.png": (STILLS / "S07.png", None),
    "09-compare.png": (STILLS / "S06.png", None),
    # CodeBuddy evidence: the right part of the IDE window (title bar, the CodeBuddy panel down to its
    # checkpoint row). Same box on both screenshots, which are the same window at the same size.
    "10-codebuddy-fix.png": (PROOF / "04-CodeBuddy-test-fix.png", (1796, 14, 3098, 1493)),
    "10-codebuddy-measures.png": (PROOF / "05-CodeBuddy-comparison.png", (1796, 14, 3098, 1493)),
    # Link thumbnails, 16:10. Today's pages, before the restyle: the lead replaces all six.
    "link-twin.png": (STILLS / "S01.png", (240, 80, 1680, 980)),
    "link-concourse.png": (SITES_BEFORE / "landing-desktop.png", (504, 123, 1372, 665)),
    "link-console.png": (SITES_BEFORE / "console-desktop.png", (130, 349, 860, 805)),
    "link-evidence.png": (SITES_BEFORE / "benchmark-desktop.png", (150, 180, 1100, 774)),
    "link-analysis.png": (SITES_BEFORE / "analysis-desktop.png", (218, 200, 1222, 828)),
    "link-trial.png": (SITES_BEFORE / "uplink-desktop.png", (250, 100, 1190, 688)),
}


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--force", action="store_true", help="overwrite shots even when they were replaced")
    args = ap.parse_args()

    SHOTS.mkdir(parents=True, exist_ok=True)
    manifest_path = SHOTS / "manifest.json"
    old = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"shots": {}}
    out: dict[str, dict] = {}
    for name, (src, box) in PLAN.items():
        dst = SHOTS / name
        prev = old["shots"].get(name)
        if dst.exists() and prev and sha256(dst) != prev["placeholder_sha256"] and not args.force:
            print(f"kept  {name}: already replaced by a final capture")
            out[name] = prev
            continue
        if not src.exists():
            print(f"MISSING source for {name}: {src}", file=sys.stderr)
            return 1
        with Image.open(src) as im:
            im.load()
            src_size = im.size
            piece = im.crop(box) if box else im.copy()
            piece.save(dst, format="PNG")
        out[name] = {
            "source": src.as_posix(),
            "source_size": list(src_size),
            "source_sha256": sha256(src),
            "crop_box": list(box) if box else None,
            "size": list(piece.size),
            "placeholder_sha256": sha256(dst),
        }
        print(f"wrote {name}: {piece.size[0]} x {piece.size[1]} from {src.name}{' crop ' + str(box) if box else ''}")
    manifest_path.write_text(json.dumps({"note": "Written by make_placeholder_shots.py. placeholder_sha256 is the hash of the first picture put in each slot; a different hash means a final capture has replaced it.", "shots": out}, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
