"""Evaluate one timestamped alert take against dense, independent video annotations."""
import argparse
import csv
import json
import math
import re
from fractions import Fraction
from pathlib import Path


HEADER = "kind,clipId,source,seq,mediaTimeMs,observedAt,receivedAt,queueCount,passageCount,candidateAt,action,decisionAt,elapsedMs".split(",")
LABELS = {"queue": {"Queue": True, "No queue": False, "Unknown": None},
          "passage": {"Blocked": True, "Clear": False, "Unknown": None}}
VIDEO_TARGET = {"queue": "video", "passage": "passage_video"}
SOURCE = {"recording", "benchmark-replay"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def integer(row, key):
    text = row[key]
    require(isinstance(text, str) and re.fullmatch(r"[0-9]+", text), f"Invalid {key}")
    return int(text)


def read_log(path, server_minus_sender_ms=None):
    if server_minus_sender_ms is not None:
        require(math.isfinite(server_minus_sender_ms), "Clock offset must be a finite number of milliseconds")
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        require(reader.fieldnames == HEADER, "Expected the full supervisor export CSV header")
        rows = list(reader)
    require(rows, "No observations in supervisor export")
    clips, sources = set(), set()
    observations, decisions, alerts = [], {}, {}
    active = None
    for line, r in enumerate(rows, 2):
        require(set(r) == set(HEADER) and None not in r.values(), f"Incomplete CSV row {line}")
        require(re.fullmatch(r"[0-9a-f]{64}", r["clipId"]), f"Missing or invalid clip digest on row {line}")
        clips.add(r["clipId"])
        sources.add(r["source"])
        require(len(clips) == len(sources) == 1 and sources <= SOURCE, "Use one identified clip and one recorded source per export")
        e = {k: integer(r, k) for k in ("seq", "mediaTimeMs", "observedAt", "receivedAt", "queueCount", "passageCount")}
        candidate = integer(r, "candidateAt") if r["candidateAt"] else None
        if r["kind"] == "decision":
            require(observations and e == observations[-1] and candidate is not None and candidate == active,
                    f"Decision on row {line} does not match the latest active observation")
            at, elapsed = integer(r, "decisionAt"), integer(r, "elapsedMs")
            require(candidate not in decisions and r["action"] in ("confirm", "dismiss") and at >= e["receivedAt"]
                    and at - candidate == elapsed, f"Duplicate or inconsistent decision on row {line}")
            decisions[candidate] = {"action": r["action"], "at_ms": at, "response_ms": elapsed}
            continue
        require(r["kind"] == "observation" and not any(r[k] for k in ("action", "decisionAt", "elapsedMs")),
                f"Invalid observation on row {line}")
        if observations:
            prev = observations[-1]
            require(e["seq"] == prev["seq"] + 1, f"Noncontiguous sequence on row {line}; re-run the full take")
            require(e["mediaTimeMs"] > prev["mediaTimeMs"] and e["observedAt"] > prev["observedAt"]
                    and e["receivedAt"] >= prev["receivedAt"], f"Rewound or nonmonotonic take on row {line}")
        if candidate is not None and candidate != active:
            require(candidate not in alerts and candidate == e["receivedAt"],
                    f"Missing or repeated originating alert observation on row {line}")
            when = e["mediaTimeMs"]
            lag = None
            if server_minus_sender_ms is not None:
                lag = (candidate - e["observedAt"]) - server_minus_sender_ms
                require(lag >= 0, f"Negative calibrated alert transit time on row {line}; check the measured clock offset")
                when += lag
            alerts[candidate] = {"candidate_at_ms": candidate, "source_media_ms": e["mediaTimeMs"],
                                 "observed_to_alert_ms": lag, "alert_media_ms": when}
        active = candidate
        observations.append(e)
    require(observations, "Export has no observations")
    for candidate, alert in alerts.items():
        alert["decision"] = decisions.get(candidate)
    return clips.pop(), sources.pop(), observations, list(alerts.values())


def read_labels(path, clip, split, annotation_id):
    with path.open(encoding="utf-8-sig") as file:
        tasks = json.load(file)
    require(isinstance(tasks, list) and all(isinstance(t, dict) and isinstance(t.get("data"), dict) for t in tasks),
            "Expected a Label Studio JSON task array")
    matches = [t for t in tasks if t["data"].get("clip_id") == clip]
    require(len(matches) == 1, "Expected exactly one task matching the recording SHA-256")
    task = matches[0]
    data = task["data"]
    require(data.get("split") == split, f"Task split is not {split}")
    require(isinstance(data.get("video"), str) and data["video"], "Task is missing its video")
    count = data.get("frame_count")
    require(type(count) is int and count > 0, "Expected positive integer frame_count")
    try:
        fps = Fraction(str(data["fps"]))
    except (KeyError, ValueError, ZeroDivisionError):
        raise ValueError("Expected positive constant fps") from None
    require(fps > 0, "Expected positive constant fps")
    annotations = task.get("annotations")
    require(isinstance(annotations, list) and all(isinstance(a, dict) for a in annotations), "Expected completed annotations")
    choices = [a for a in annotations if not (a.get("was_cancelled") or a.get("skipped"))]
    if annotation_id is not None:
        choices = [a for a in choices if a.get("id") is not None and str(a["id"]) == str(annotation_id)]
    elif len(choices) > 1:
        choices = [a for a in choices if a.get("ground_truth") is True]
    require(len(choices) == 1, "Select one completed annotation with --annotation-id, or mark one adjudicated ground truth")
    annotation = choices[0]
    frames = {control: [] for control in LABELS}
    results = annotation.get("result")
    require(isinstance(results, list), "Completed annotation has no result list")
    for result in results:
        require(isinstance(result, dict), "Invalid label result")
        control = result.get("from_name")
        require(isinstance(control, str) and control in LABELS and result.get("type") == "timelinelabels"
                and result.get("to_name") == VIDEO_TARGET[control],
                "Unexpected result control or target; use the supplied labelling config")
        require(result.get("origin", "manual") == "manual", "Use independent manual annotations, not prediction results")
        value = result.get("value")
        require(isinstance(value, dict), "Invalid TimelineLabels value")
        labels, ranges = value.get("timelinelabels"), value.get("ranges")
        require(isinstance(labels, list) and len(labels) == 1 and isinstance(labels[0], str) and labels[0] in LABELS[control],
                f"Invalid {control} label")
        require(isinstance(ranges, list) and ranges, f"No frame range for {control}")
        for span in ranges:
            require(isinstance(span, dict), "Invalid frame range")
            a, b = span.get("start"), span.get("end")
            require(type(a) is int and type(b) is int and 1 <= a <= b <= count, f"Invalid 1-based inclusive {control} frame range")
            frames[control].append((a, b, LABELS[control][labels[0]]))
    dense = {}
    for control, spans in frames.items():
        dense[control] = []
        for a, b, val in sorted(spans, key=lambda s: s[0]):
            require(a == len(dense[control]) + 1, f"{control} has overlapping or unlabelled frames")
            dense[control].extend([val] * (b - a + 1))
        require(len(dense[control]) == count, f"Incomplete {control} timeline: explicitly label unclear frames Unknown")
    return dense, fps, annotation.get("id")


def check_coverage(obs, count, fps):
    frame_ms = Fraction(1000, 1) / fps
    duration = count * frame_ms
    times = [o["mediaTimeMs"] for o in obs]
    gaps = [b - a for a, b in zip(times, times[1:])]
    tail = duration - times[-1]
    require(0 < tail, "Observation at or beyond the end of the labelled clip")
    require(times[0] <= 500 and tail <= 1001,
            "Incomplete clip coverage: start the replay at the beginning and run through the final sample")
    require(max(gaps, default=0) <= 1500, "Insufficient media coverage: internal gap at one-hertz cadence")
    offsets = [o["observedAt"] - o["mediaTimeMs"] for o in obs]
    drift = max(offsets) - min(offsets)
    require(drift <= 1500, "Paused or time-scaled recording; use a continuous real-time take")
    return {"observations": len(obs), "first_media_ms": times[0], "last_media_ms": times[-1],
            "duration_ms": round(float(duration), 3), "tail_ms": round(float(tail), 3),
            "max_sample_gap_ms": max(gaps, default=0), "wall_media_drift_ms": drift}


def score_reference(frames, fps, alerts, timing_basis):
    frame_ms = Fraction(1000, 1) / fps
    episodes, membership = [], {}
    current = None
    for i, state in enumerate(frames):
        if state is False:
            current = None
        elif state is True:
            if current is None:
                current = {"first_positive_frame": i + 1, "onset_censored": i == 0 or frames[i - 1] is None,
                           "matched_candidate_at_ms": None, "time_to_alert_ms": None,
                           "source_detection_delay_ms": None, "network_inclusive_delay_ms": None}
                episodes.append(current)
            current["last_positive_frame"] = i + 1
            membership[i] = current
    outcomes = []
    counts = {"matched": 0, "false": 0, "duplicate": 0, "unknown": 0, "outside_clip": 0}
    for alert in alerts:
        when = alert["alert_media_ms"]
        i = int(Fraction(str(when)) // frame_ms)
        if not 0 <= i < len(frames):
            outcome = "outside_clip"
        elif frames[i] is None:
            outcome = "unknown"
        elif frames[i] is False:
            outcome = "false"
        else:
            ep = membership[i]
            if ep["matched_candidate_at_ms"] is not None:
                outcome = "duplicate"
            else:
                outcome = "matched"
                ep["matched_candidate_at_ms"] = alert["candidate_at_ms"]
                if not ep["onset_censored"]:
                    delay = round(float(when - (ep["first_positive_frame"] - 1) * frame_ms), 3)
                    ep["time_to_alert_ms"] = delay
                    field = "source_detection_delay_ms" if timing_basis == "source_frame" else "network_inclusive_delay_ms"
                    ep[field] = delay
        counts[outcome] += 1
        outcomes.append({"candidate_at_ms": alert["candidate_at_ms"], "outcome": outcome})
    return {"labelled_frames": len(frames) - frames.count(None), "unknown_frames": frames.count(None),
            "episodes": len(episodes), "matched_episodes": counts["matched"], "missed_episodes": len(episodes) - counts["matched"],
            "false_alerts": counts["false"] + counts["duplicate"], "duplicate_alerts": counts["duplicate"],
            "excluded_alerts_unknown": counts["unknown"], "excluded_alerts_outside_clip": counts["outside_clip"],
            "episode_details": episodes, "alert_outcomes": outcomes}


def evaluate(labels_path, log_path, split="held-out", annotation_id=None, server_minus_sender_ms=None):
    clip, source, observations, alerts = read_log(log_path, server_minus_sender_ms)
    labels, fps, selected = read_labels(labels_path, clip, split, annotation_id)
    passage = labels["passage"]
    associated = [False if q is False or p is False else None if q is None or p is None else True
                  for q, p in zip(labels["queue"], passage)]
    timing_basis = "source_frame" if server_minus_sender_ms is None else "calibrated_service_receipt"
    return {"clip_id": clip, "split": split, "source": source, "annotation_id": selected, "fps": float(fps),
            "timing_basis": timing_basis, "server_minus_sender_ms": server_minus_sender_ms,
            "coverage": check_coverage(observations, len(passage), fps), "alerts": alerts,
            "physical_passage_blockage": score_reference(passage, fps, alerts, timing_basis),
            "queue_associated_blockage": score_reference(associated, fps, alerts, timing_basis)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("labels", type=Path, help="Native Label Studio JSON export")
    parser.add_argument("supervisor_csv", type=Path, help="Complete supervisor observations and decisions CSV")
    parser.add_argument("--split", choices=("held-out", "development"), default="held-out")
    parser.add_argument("--annotation-id", help="Explicitly select a reviewed Label Studio annotation")
    parser.add_argument("--server-minus-sender-ms", type=float, help="Measured service clock minus sender clock in ms; enables receipt-time scoring (0 for verified synchronised clocks)")
    args = parser.parse_args()
    try:
        report = evaluate(args.labels, args.supervisor_csv, args.split, args.annotation_id, args.server_minus_sender_ms)
        print(json.dumps(report, ensure_ascii=False, indent=2))
    except (OSError, ValueError, csv.Error) as exc:
        parser.exit(2, f"Cannot score: {exc}\n")


if __name__ == "__main__":
    main()
