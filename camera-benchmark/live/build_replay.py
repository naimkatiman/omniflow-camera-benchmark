"""Build the phone replay from the published one-second RF-DETR/ByteTrack samples."""
import csv
import json
from pathlib import Path


root = Path(__file__).resolve().parents[1]
frames = {i: {"frame": i, "queueCount": 0, "passageCount": 0} for i in range(0, 383, 25)}
with (root / "public/occupancy-anchors.csv").open(newline="") as source:
    for row in csv.DictReader(source):
        x = float(row["anchor_x"])
        y = float(row["anchor_y"])
        if 32 <= y < 252 and 96 <= x < 256:
            zone = "queueCount" if x < 160 else "passageCount"
            frames[int(row["frame"])][zone] += 1

replay = {
    "clip": "CAVIAR EnterExitCrossingPaths1cor (Lisbon)",
    "clipId": "f8363a5492e57787647c0e9e525b749a864e3bcbaee48a7353060525428a1367",
    "fps": 25,
    "frames": list(frames.values()),
}
destination = root / "live/site/replay.json"
destination.parent.mkdir(exist_ok=True)
destination.write_text(json.dumps(replay, indent=2) + "\n", encoding="utf-8", newline="\n")
