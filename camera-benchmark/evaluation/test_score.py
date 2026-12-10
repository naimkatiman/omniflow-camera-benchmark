"""Regression checks for independent labels and clip-time episode matching."""
import csv
import json
from itertools import groupby
from pathlib import Path
import tempfile
import unittest

if __package__:
    from .score import HEADER, evaluate
else:
    from score import HEADER, evaluate


DIGEST = "a" * 64
EPOCH = 200000


def ranges(control, states):
    start = 1
    for label, group in groupby(states):
        end = start + len(list(group)) - 1
        yield {"from_name": control, "to_name": "video" if control == "queue" else "passage_video",
               "type": "timelinelabels", "origin": "manual",
               "value": {"ranges": [{"start": start, "end": end}], "timelinelabels": [label]}}
        start = end + 1


def task(passage, queue=None, fps=1):
    if queue is None:
        queue = ["Queue"] * len(passage)
    return {"data": {"video": "/data/clip.mp4", "clip_id": DIGEST, "fps": fps, "frame_count": len(passage), "split": "held-out"},
            "annotations": [{"id": 3, "result": list(ranges("queue", queue)) + list(ranges("passage", passage))}]}


def sample(second, active=None, lag=0):
    received = EPOCH + second * 1000 + lag
    return {"kind": "observation", "clipId": DIGEST, "source": "recording", "seq": 20 + second, "mediaTimeMs": second * 1000,
            "observedAt": EPOCH + second * 1000, "receivedAt": received, "queueCount": 2, "passageCount": 1,
            "candidateAt": active if active is not None else "", "action": "", "decisionAt": "", "elapsedMs": ""}


class ScoreTests(unittest.TestCase):
    def run_case(self, t, rows, **args):
        with tempfile.TemporaryDirectory() as folder:
            labels, log = Path(folder) / "labels.json", Path(folder) / "log.csv"
            labels.write_text(json.dumps([t]), encoding="utf-8")
            with log.open("w", newline="", encoding="utf-8") as out:
                writer = csv.DictWriter(out, HEADER)
                writer.writeheader()
                writer.writerows(rows)
            return evaluate(labels, log, **args)

    def test_receipt_instant_and_response_use_separate_clocks(self):
        # Alert is raised on media frame 3 after 200 ms of inference and transport.
        raised = EPOCH + 2200
        rows = [sample(0), sample(1), sample(2, raised, 200), sample(3, raised), sample(4)]
        rows.insert(4, {**rows[3], "kind": "decision", "action": "dismiss", "decisionAt": raised + 910, "elapsedMs": 910})
        report = self.run_case(task(["Clear", "Blocked", "Blocked", "Blocked", "Clear"],
                                    ["No queue", "No queue", "Queue", "Queue", "No queue"]), rows, server_minus_sender_ms=0)
        p = report["physical_passage_blockage"]
        q = report["queue_associated_blockage"]
        self.assertEqual(p["episode_details"][0]["time_to_alert_ms"], 1200)
        self.assertEqual(q["episode_details"][0]["time_to_alert_ms"], 200)
        self.assertEqual((p["episodes"], p["matched_episodes"], p["false_alerts"]), (1, 1, 0))
        self.assertEqual(report["alerts"][0]["decision"]["response_ms"], 910)
        self.assertEqual(len(report["alerts"]), 1)

    def test_projected_alert_can_cross_a_label_boundary(self):
        raised = EPOCH + 1100
        rows = [sample(0, raised, 1100), sample(1, raised, 200), sample(2)]
        t = task(["Clear", "Blocked", "Clear"])
        default = self.run_case(t, rows)["physical_passage_blockage"]
        self.assertEqual((default["false_alerts"], default["missed_episodes"]), (1, 1))
        report = self.run_case(t, rows, server_minus_sender_ms=0)
        p = report["physical_passage_blockage"]
        self.assertEqual(p["matched_episodes"], 1)
        self.assertEqual(p["episode_details"][0]["time_to_alert_ms"], 100)
        self.assertIsNone(report["alerts"][0]["decision"])

    def test_unsynchronised_device_keeps_clip_accuracy_and_relay_response(self):
        raised = EPOCH + 372  # Sender clock reads 628 ms ahead on the triggering observation.
        rows = [sample(0, lag=-628), sample(1, raised, -628), sample(2, lag=-628)]
        rows.insert(2, {**rows[1], "kind": "decision", "action": "confirm", "decisionAt": raised + 310, "elapsedMs": 310})
        t = task(["Clear", "Blocked", "Clear"])
        default = self.run_case(t, rows)
        d = default["physical_passage_blockage"]["episode_details"][0]
        self.assertEqual(default["timing_basis"], "source_frame")
        self.assertEqual(d["source_detection_delay_ms"], 0)
        self.assertIsNone(d["network_inclusive_delay_ms"])
        self.assertIsNone(default["alerts"][0]["observed_to_alert_ms"])
        self.assertEqual(default["alerts"][0]["decision"]["response_ms"], 310)
        calibrated = self.run_case(t, rows, server_minus_sender_ms=-680.5)
        c = calibrated["physical_passage_blockage"]["episode_details"][0]
        self.assertEqual(calibrated["timing_basis"], "calibrated_service_receipt")
        self.assertIsNone(c["source_detection_delay_ms"])
        self.assertEqual(c["network_inclusive_delay_ms"], 52.5)
        with self.assertRaisesRegex(ValueError, "Negative calibrated"):
            self.run_case(t, rows, server_minus_sender_ms=0)
        with self.assertRaisesRegex(ValueError, "finite"):
            self.run_case(t, rows, server_minus_sender_ms=float("nan"))

    def test_early_alert_is_false_even_if_still_open_during_episode(self):
        rows = [sample(0, EPOCH), sample(1, EPOCH), sample(2, EPOCH), sample(3)]
        p = self.run_case(task(["Clear", "Blocked", "Blocked", "Clear"]), rows)["physical_passage_blockage"]
        self.assertEqual((p["missed_episodes"], p["false_alerts"]), (1, 1))

    def test_unknown_censoring_and_duplicate_alerts(self):
        rows = [sample(0), sample(1,EPOCH+1000), sample(2), sample(3,EPOCH+3000), sample(4), sample(5,EPOCH+5000)]
        report = self.run_case(task(["Blocked","Blocked","Unknown","Blocked","Clear","Unknown"],
                                    ["Queue","Queue","Queue","Queue","Queue","No queue"]), rows)
        p, q = report["physical_passage_blockage"], report["queue_associated_blockage"]
        self.assertEqual((p["episodes"], p["unknown_frames"], p["duplicate_alerts"], p["false_alerts"], p["excluded_alerts_unknown"]), (1, 2, 1, 1, 1))
        self.assertEqual((q["unknown_frames"], q["excluded_alerts_unknown"], q["false_alerts"]), (1, 0, 2))
        self.assertIsNone(p["episode_details"][0]["time_to_alert_ms"])

    def test_complete_zero_alert_clip_with_fractional_tail(self):
        t = task(["Clear"] * 382 + ["Blocked"], fps=25)
        report = self.run_case(t, [sample(i) for i in range(16)])
        self.assertEqual(report["coverage"]["tail_ms"], 320)
        ep = report["physical_passage_blockage"]["episode_details"][0]
        self.assertEqual((ep["first_positive_frame"], ep["last_positive_frame"]), (383,383))
        self.assertEqual(report["physical_passage_blockage"]["missed_episodes"], 1)
        self.assertEqual(report["alerts"], [])

    def test_outside_clip_alert_reported_separately(self):
        rows = [sample(0), sample(1, EPOCH + 2000, 1000)]
        p = self.run_case(task(["Clear", "Blocked"]), rows, server_minus_sender_ms=0)["physical_passage_blockage"]
        self.assertEqual((p["missed_episodes"], p["excluded_alerts_outside_clip"], p["false_alerts"]), (1, 1, 0))

    def test_label_boundaries_and_identity_are_required(self):
        for mutation, expected in [
            (lambda t: t["data"].update(clip_id="b"*64), "SHA-256"),
            (lambda t: t["data"].update(split="development"), "split"),
            (lambda t: t["annotations"][0]["result"][0]["value"]["ranges"][0].update(start=0), "1-based"),
            (lambda t: t["annotations"][0]["result"][0]["value"]["ranges"][0].update(start=2), "unlabelled"),
            (lambda t: t["annotations"][0]["result"].append(t["annotations"][0]["result"][0]), "overlapping"),
            (lambda t: t["annotations"][0]["result"][0].update(origin="prediction"), "manual"),
            (lambda t: t["annotations"][0]["result"][0].update(to_name="passage_video"), "target"),
            (lambda t: t["annotations"][0]["result"][-1].update(to_name="video"), "target"),
            (lambda t: t["annotations"][0]["result"].pop(), "Incomplete passage"),
        ]:
            with self.subTest(expected=expected):
                t = task(["Clear","Clear"])
                mutation(t)
                with self.assertRaisesRegex(ValueError, expected):
                    self.run_case(t,[sample(0),sample(1)])

    def test_ambiguity_requires_selection_or_adjudication(self):
        t = task(["Clear"])
        t["annotations"].append({**t["annotations"][0], "id": 5})
        with self.assertRaisesRegex(ValueError, "Select one"):
            self.run_case(t, [sample(0)])
        self.assertEqual(self.run_case(t, [sample(0)], annotation_id="5")["annotation_id"], 5)
        t["annotations"][0]["ground_truth"] = True
        self.assertEqual(self.run_case(t, [sample(0)])["annotation_id"], 3)
        t["data"]["split"] = "development"
        self.assertEqual(self.run_case(t, [sample(0)], split="development")["split"], "development")

    def test_incomplete_mixed_or_rewound_runs_refused(self):
        t = task(["Clear"] * 4)
        for rows, err in [
            ([sample(0),sample(1)], "Incomplete clip coverage"),
            ([sample(1),sample(2),sample(3)], "Incomplete clip coverage"),
            ([sample(0),sample(2),sample(3)], "Noncontiguous"),
            ([sample(0),{**sample(1),"mediaTimeMs":0}], "Rewound"),
            ([sample(0),{**sample(1),"mediaTimeMs":2000},sample(3) | {"seq":22}], "internal gap"),
            ([sample(0),sample(1) | {"clipId":"b"*64}], "one identified clip"),
            ([sample(0),sample(1, EPOCH + 500)], "originating alert"),
            ([sample(0),sample(1) | {"kind":"decision"}], "latest active observation"),
        ]:
            with self.subTest(err=err), self.assertRaisesRegex(ValueError,err):
                self.run_case(t,rows)


if __name__ == "__main__":
    unittest.main()
