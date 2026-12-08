import json
import unittest

from build import OUTPUT, build
from camera import _measure, camera_report
from queues import compare_queues


class AnalysisTests(unittest.TestCase):
    def test_boundary_and_interrupted_tracks(self):
        frames = [[(1, 191, 80)], [(1, 192, 80)], [(1, 193, -1)], [(1, 190, 80)]]
        self.assertEqual(_measure(frames), ([(1, 0), (0, 1), (0, 0), (1, 0)], [(1, 1, 1)]))

    def test_shapely_reproduces_the_independent_clip_benchmark(self):
        clip = camera_report()
        self.assertEqual((clip["frames"], clip["observed_entries"], clip["observed_exits"]), (383, 1, 1))
        self.assertEqual(clip["matched_crossings"], 2)
        self.assertEqual(clip["occupancy"]["left"]["exact_frames"], 39)
        self.assertEqual(clip["occupancy"]["right"]["exact_frames"], 335)

    def test_zero_demand_does_not_generate_customers(self):
        for row in compare_queues(0, 15.32)["scenarios"]:
            self.assertEqual((row["arrivals"], row["served"], row["p95_wait_s"]), (0, 0, 0))

    def test_served_evidence_reproduces_both_experiments(self):
        results = build()
        self.assertEqual(json.loads(OUTPUT.read_text(encoding="utf-8")), results)
        for case in results["cases"]:
            rows = case["scenarios"]
            self.assertEqual(len({row["arrivals"] for row in rows}), 1)
            for row in rows:
                self.assertEqual(row["arrivals"], row["served"])
                self.assertEqual(row["corridor"]["completed_walkers"], row["corridor"]["total_walkers"])
        peak, lower = results["cases"]
        self.assertEqual(peak["ranking"], ["extra_counter", "redirect", "baseline"])
        self.assertEqual(lower["ranking"][0], "baseline")


if __name__ == "__main__":
    unittest.main()
