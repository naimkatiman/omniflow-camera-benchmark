"""Run the CAVIAR EnterExitCrossingPaths1cor occupancy and crossing benchmark."""
import csv
import hashlib
import json
import time
import xml.etree.ElementTree as ET
from importlib.metadata import version
from pathlib import Path

import av
import supervision as sv
import torch
from rfdetr import RFDETRNano
from trackers import ByteTrackTracker

ROOT = Path(__file__).resolve().parent
VIDEO = ROOT / ".run/EnterExitCrossingPaths1cor.mpg"
LABELS = ROOT / ".run/ceecp1gt.xml"
FPS, MID_X, TOLERANCE = 25, 192, 5


def measure(frame, positions, previous, events):
    """One side per ID. Count side changes only across consecutive frames."""
    if len(positions) != len(dict(positions)):
        raise ValueError(f"Duplicate track ID in frame {frame}")
    right = 0
    for track_id, x in positions:
        side = int(x >= MID_X)
        right += side
        last_frame, last_side = previous.get(track_id, (-2, side))
        if last_frame == frame - 1 and last_side != side:
            events.append(dict(frame=frame, track_id=track_id,
                               direction="left_to_right" if side else "right_to_left"))
        previous[track_id] = frame, side
    return len(positions) - right, right


def main():
    for path, digest in [(VIDEO, "f8363a5492e57787647c0e9e525b749a864e3bcbaee48a7353060525428a1367"),
                         (LABELS, "3525985d2ee60fdd91a584a1c6fd8b70f335c19c9bc26280d785b1c4e8ae123f")]:
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Unexpected input: {path}")
    torch.set_num_threads(4)
    model = RFDETRNano(device="cpu")
    tracker = ByteTrackTracker(frame_rate=FPS)
    frames = ET.parse(LABELS).getroot().findall("frame")
    pred_history, label_history = {}, {}
    pred_events, label_events, rows, tracks = [], [], [], []
    start = time.perf_counter()
    with av.open(str(VIDEO)) as video:
        stream = video.streams.video[0]
        assert (stream.width, stream.height, stream.average_rate) == (384, 288, FPS)
        for i, frame in enumerate(video.decode(stream)):
            detections = model.predict(frame.to_ndarray(format="rgb24"), threshold=0.1)
            people = detections[detections.class_id == 1]
            updated = tracker.update(people)
            confirmed = updated[updated.tracker_id >= 0]
            anchors = confirmed.get_anchors_coordinates(sv.Position.BOTTOM_CENTER)
            positions = [(int(k), float(x)) for k, (x, _) in zip(confirmed.tracker_id, anchors, strict=True)]
            pred = measure(i, positions, pred_history, pred_events)
            for (k, x), conf in zip(positions, confirmed.confidence, strict=True):
                tracks.append((i, k, x, float(conf)))
            label = frames[i]
            assert int(label.attrib["number"]) == i
            objects = [(int(obj.attrib["id"]), float(obj.find("box").attrib["xc"]))
                       for obj in label.findall("objectlist/object")]
            truth = measure(i, objects, label_history, label_events)
            rows.append((i, *truth, *pred))
            if i % 50 == 0:
                print(f"Frame {i + 1}/{len(frames)}", flush=True)
    assert len(rows) == len(frames) == 383
    elapsed = time.perf_counter() - start
    occupancy = {}
    for side, col in [("left", 1), ("right", 2)]:
        errors = [row[col + 2] - row[col] for row in rows]
        occupancy[side] = dict(labelled_person_frames=sum(row[col] for row in rows),
                               predicted_person_frames=sum(row[col + 2] for row in rows),
                               absolute_error=sum(map(abs, errors)),
                               mae=sum(map(abs, errors)) / len(rows),
                               exact_frames=errors.count(0))
    unmatched = pred_events.copy()
    matched = []
    for label in label_events:
        candidates = [p for p in unmatched if p["direction"] == label["direction"]
                      and abs(p["frame"] - label["frame"]) <= TOLERANCE]
        if candidates:
            p = min(candidates, key=lambda event: abs(event["frame"] - label["frame"]))
            unmatched.remove(p)
            matched.append(dict(label=label, prediction=p))
    for name, header, data in [
        ("counts.csv", ("frame", "label_left", "label_right", "pred_left", "pred_right"), rows),
        ("tracks.csv", ("frame", "track_id", "anchor_x", "confidence"), tracks),
    ]:
        with (ROOT / name).open("w", newline="") as out:
            writer = csv.writer(out)
            writer.writerow(header)
            writer.writerows(data)
    results = dict(frames=len(rows), fps=FPS, boundary_x=MID_X, tolerance_frames=TOLERANCE,
                   model="RFDETRNano COCO", threshold=0.1, device="cpu", cpu_threads=4,
                   versions={p: version(p) for p in ["rfdetr", "supervision", "trackers", "torch", "av"]},
                   elapsed_seconds=elapsed, occupancy=occupancy, labelled_crossings=label_events,
                   predicted_crossings=pred_events, matched_crossings=matched)
    (ROOT / "results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
