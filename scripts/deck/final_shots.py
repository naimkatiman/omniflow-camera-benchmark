"""Replaces the placeholder pictures in scripts/deck/shots/ with final captures.

Every picture is a plain copy or a plain rectangular crop of a capture: nothing is retouched, resized or
recoloured. shots/manifest.json is left alone, so the build sees these as final captures that replaced the
placeholders, and stops until the facts read off each picture are re-read and re-stamped
(python -I scripts/deck/build_deck.py --stamp-shots).

    python -I scripts/deck/final_shots.py --stills cook/stills/r05 --sites cook/sites/s02 [--compare <png>] [--journey <png>]

--stills   folder with S01.png to S08.png at 1920 x 1080 (the store twin, real engine)
--sites    folder with <page>-firstload-desktop.png at 1440 x 900 for concourse, console, evidence, analysis, trial
--compare  a 1920 x 1080 capture of the compare view with "More measures" open (default: S06.png)
--journey  a 1920 x 1080 capture of the whole store at another moment than S01 (default: S03.png)

The two CodeBuddy pictures are not touched: they are original evidence.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
SHOTS = HERE / "shots"

# 16:10 out of a 1920 x 1080 still, centred.
TWIN_LINK_BOX = (96, 0, 1824, 1080)
# The journey slide shows the left 1500 px under the top bar, as the placeholder did.
JOURNEY_BOX = (0, 90, 1500, 934)


def put(name: str, src: Path, box: tuple[int, int, int, int] | None, want: tuple[int, int] | None) -> bool:
    if not src.exists():
        print(f"MISSING {name}: {src}", file=sys.stderr)
        return False
    with Image.open(src) as im:
        if want and im.size != want:
            print(f"WRONG SIZE {name}: {src} is {im.size[0]} x {im.size[1]}, expected {want[0]} x {want[1]}", file=sys.stderr)
            return False
        out = im.crop(box) if box else im.copy()
        out.save(SHOTS / name, format="PNG")
        print(f"wrote {name}: {out.size[0]} x {out.size[1]} from {src.relative_to(REPO) if src.is_relative_to(REPO) else src}")
    return True


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--stills", required=True)
    ap.add_argument("--sites", required=True)
    ap.add_argument("--compare")
    ap.add_argument("--journey")
    args = ap.parse_args()
    stills = (REPO / args.stills).resolve()
    sites = (REPO / args.sites).resolve()
    full = (1920, 1080)
    page = (1440, 900)
    compare = Path(args.compare).resolve() if args.compare else stills / "S06.png"
    journey = Path(args.journey).resolve() if args.journey else stills / "S03.png"

    plan = [
        ("01-title-store.png", stills / "S01.png", None, full),
        ("02-journey.png", journey, JOURNEY_BOX, full),
        ("03-entrance.png", stills / "S08.png", None, full),
        ("04-sale-floor.png", stills / "S03.png", None, full),
        ("05-fitting-rooms.png", stills / "S04.png", None, full),
        ("06-checkout.png", stills / "S02.png", None, full),
        ("07-staff-task.png", stills / "S05.png", None, full),
        ("08-link.png", stills / "S07.png", None, full),
        ("09-compare.png", compare, None, full),
        ("link-twin.png", stills / "S01.png", TWIN_LINK_BOX, full),
        ("link-concourse.png", sites / "concourse-firstload-desktop.png", None, page),
        ("link-console.png", sites / "console-firstload-desktop.png", None, page),
        ("link-evidence.png", sites / "evidence-firstload-desktop.png", None, page),
        ("link-analysis.png", sites / "analysis-firstload-desktop.png", None, page),
        ("link-trial.png", sites / "trial-firstload-desktop.png", None, page),
    ]
    ok = all([put(*row) for row in plan])
    print("final shots written; re-read the facts with a shot, then --stamp-shots" if ok else "FINAL SHOTS INCOMPLETE")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
