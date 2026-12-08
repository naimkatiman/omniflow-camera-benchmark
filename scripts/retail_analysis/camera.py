"""Score two image-space zones in the labelled CAVIAR corridor clip."""
import argparse
import gzip
import hashlib
import json
import xml.etree.ElementTree as ET
from importlib.metadata import version
from pathlib import Path
from tempfile import NamedTemporaryFile

from shapely import Point, box

FIXTURE = Path(__file__).with_name("caviar-anchors.json.gz")
CLIP = "EnterExitCrossingPaths1cor"
WIDTH, HEIGHT, FPS, N_FRAMES = 384, 288, 25, 383
LEFT = box(0, 0, WIDTH / 2, HEIGHT)
RIGHT = box(WIDTH / 2, 0, WIDTH, HEIGHT)
INPUTS = {
    CLIP + ".mpg": "f8363a5492e57787647c0e9e525b749a864e3bcbaee48a7353060525428a1367",
    "ceecp1gt.xml": "3525985d2ee60fdd91a584a1c6fd8b70f335c19c9bc26280d785b1c4e8ae123f",
}


def refresh(input_dir):
    """Recreate the offline anchors with the original video, XML and COCO model."""
    import av
    import supervision as sv
    import torch
    from rfdetr import RFDETRNano
    from trackers import ByteTrackTracker

    for filename, digest in INPUTS.items():
        if hashlib.sha256((input_dir / filename).read_bytes()).hexdigest() != digest:
            raise ValueError(f"Unexpected contents for {filename}")
    labels = ET.parse(input_dir / "ceecp1gt.xml").getroot().findall("frame")
    if [int(f.get("number")) for f in labels] != list(range(N_FRAMES)):
        raise ValueError("Ground-truth sequence is incomplete")
    torch.set_num_threads(4)
    model = RFDETRNano(device="cpu")
    tracker = ByteTrackTracker(frame_rate=FPS)
    observations = []
    with av.open(str(input_dir / (CLIP + ".mpg"))) as video:
        stream = video.streams.video[0]
        if (stream.width, stream.height, stream.average_rate) != (WIDTH, HEIGHT, FPS):
            raise ValueError("Unexpected video dimensions or frame rate")
        for frame, label in zip(video.decode(stream), labels, strict=True):
            detections = model.predict(frame.to_ndarray(format="rgb24"), threshold=0.1)
            tracks = tracker.update(detections[detections.class_id == 1])
            tracks = tracks[tracks.tracker_id >= 0]
            anchors = tracks.get_anchors_coordinates(sv.Position.BOTTOM_CENTER)
            observed = [[int(tid), float(x), float(y)] for tid, (x, y) in
                        zip(tracks.tracker_id, anchors, strict=True)]
            annotated = []
            for obj in label.findall("objectlist/object"):
                b = obj.find("box").attrib
                annotated.append([int(obj.get("id")), float(b["xc"]), float(b["yc"]) + float(b["h"]) / 2])
            observations.append([annotated, observed])
    payload = {"versions": {p: version(p) for p in ("rfdetr", "trackers", "supervision", "torch", "av")},
               "frames": observations}
    encoded = json.dumps(payload, separators=(",", ":"), allow_nan=False).encode()
    with NamedTemporaryFile(dir=FIXTURE.parent, delete=False) as out:
        pending = Path(out.name)
        out.write(gzip.compress(encoded, mtime=0))
    try:
        pending.replace(FIXTURE)
    finally:
        pending.unlink(missing_ok=True)


def _measure(frames):
    counts, events = [], []
    previous = {}
    for i, anchors in enumerate(frames):
        current = {}
        for tid, x, y in anchors:
            point = Point(x, y)
            # Both polygons cover x=192. Give the common boundary to the right.
            if RIGHT.covers(point):
                side = 1
            elif LEFT.covers(point):
                side = 0
            else:
                continue
            if tid in current:
                raise ValueError(f"Duplicate track {tid} in frame {i}")
            if tid in previous and previous[tid] != side:
                events.append((i, tid, side))
            current[tid] = side
        right = sum(current.values())
        counts.append((len(current) - right, right))
        previous = current
    return counts, events


def camera_report():
    """Re-score saved bottom-centre anchors, returning only aggregate clip measurements."""
    with gzip.open(FIXTURE, "rt", encoding="utf-8") as file:
        data = json.load(file)
    frames = data["frames"]
    if len(frames) != N_FRAMES:
        raise ValueError("Incomplete camera fixture")
    truth, observed = zip(*frames, strict=True)
    labels, labelled_events = _measure(truth)
    predictions, predicted_events = _measure(observed)
    occupancy = {}
    for col, name in enumerate(("left", "right")):
        errors = [abs(p[col] - l[col]) for p, l in zip(predictions, labels, strict=True)]
        occupancy[name] = {"mae": sum(errors) / N_FRAMES, "exact_frames": errors.count(0),
                           "labelled_person_frames": sum(row[col] for row in labels),
                           "predicted_person_frames": sum(row[col] for row in predictions)}
    remaining = predicted_events.copy()
    matched_pairs = []
    for f, label_id, side in labelled_events:
        candidates = [p for p in remaining if p[2] == side and abs(p[0] - f) <= 5]
        if candidates:
            match = min(candidates, key=lambda p: abs(p[0] - f))
            remaining.remove(match)
            matched_pairs.append((label_id, match[1]))
    conflated = any(len({label for label, pred in matched_pairs if pred == target}) > 1
                    for _, target in matched_pairs)
    return {
        "clip": CLIP, "credit": "EC Funded CAVIAR project/IST 2001 37540",
        "source_url": "https://groups.inf.ed.ac.uk/vision/DATASETS/CAVIAR/CAVIARDATA1/",
        "annotation_url": "https://homepages.inf.ed.ac.uk/rbf/CAVIAR/gt.htm",
        "frames": N_FRAMES, "fps": FPS, "exposure_s": N_FRAMES / FPS, "occupancy": occupancy,
        "observed_entries": sum(side == 0 for _, _, side in predicted_events),
        "observed_exits": sum(side == 1 for _, _, side in predicted_events),
        "labelled_crossings": len(labelled_events), "predicted_crossings": len(predicted_events),
        "matched_crossings": len(matched_pairs), "match_tolerance_frames": 5,
        "identity_caveat": ("One tracker ID covered crossings by different labelled people." if conflated
                            else "Event matching evaluates crossing times and directions only."),
        "entry_proxy": "Right-to-left crossings of the corridor centre line.",
        "versions": {**data["versions"], "shapely": version("shapely")},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", metavar="INPUT_DIR", type=Path,
                        help="Rebuild the compressed anchors from the original MPEG and XML.")
    args = parser.parse_args()
    if args.refresh:
        refresh(args.refresh)
    print(json.dumps(camera_report(), indent=2))
