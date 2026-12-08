"""Regenerate the checkout intervention evidence served by the store demo."""
import json
import math
from importlib.metadata import version
from pathlib import Path
from tempfile import NamedTemporaryFile

from camera import camera_report
from crowd import simulate_corridor
from queues import compare_queues

OUTPUT = Path(__file__).resolve().parents[2] / "public/analysis/results.json"
WAIT_TARGET_S = 120
MIN_SPEED_SHARE = 0.9
CROWD_SEED = 7
RESOURCE_ORDER = {"baseline": 0, "redirect": 1, "extra_counter": 2}


def build():
    camera = camera_report()
    clear = simulate_corridor(0, CROWD_SEED)
    min_speed = clear["mean_speed_m_s"] * MIN_SPEED_SHARE
    if not math.isfinite(min_speed) or min_speed <= 0:
        raise ValueError("Unobstructed reference speed must be positive")
    corridors = {0.0: clear}
    cases = []
    for label, multiplier in [("Illustrative peak", 1.0), ("Half demand", 0.5)]:
        case = compare_queues(camera["observed_entries"], camera["exposure_s"], multiplier)
        for row in case["scenarios"]:
            overflow = row["corridor_queue_people"]
            if not math.isfinite(overflow) or overflow < 0:
                raise ValueError("Queue overflow must be finite and non-negative")
            if overflow not in corridors:
                corridors[overflow] = simulate_corridor(overflow, CROWD_SEED)
            row["corridor"] = corridors[overflow]
            speed = row["corridor"]["mean_speed_m_s"]
            wait = row["p95_wait_s"]
            if not math.isfinite(speed) or speed <= 0 or not math.isfinite(wait) or wait < 0:
                raise ValueError("Scenario speed or wait is outside the supported range")
            # Above one, this is the factor by which the worse target is missed.
            row["target_ratio"] = max(wait / WAIT_TARGET_S, min_speed / speed)
        # If two actions miss the same limiting target, prefer less aisle spill.
        # If both pass, prefer the action requiring fewer extra resources.
        ranked = sorted(case["scenarios"], key=lambda row: (
            max(1, row["target_ratio"]),
            row["corridor_queue_people"] if row["target_ratio"] > 1 else 0,
            RESOURCE_ORDER[row["id"]]))
        case.update(label=label, demand_multiplier=multiplier, ranking=[r["id"] for r in ranked])
        cases.append(case)
    return dict(camera=camera, cases=cases, wait_target_s=WAIT_TARGET_S,
                min_speed_share=MIN_SPEED_SHARE, reference_speed_m_s=clear["mean_speed_m_s"],
                libraries={p: version(p) for p in ("rfdetr", "supervision", "trackers", "shapely",
                                                     "simpy", "jupedsim", "pedpy")})


if __name__ == "__main__":
    encoded = json.dumps(build(), indent=2, allow_nan=False) + "\n"
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=OUTPUT.parent, delete=False, mode="w", encoding="utf-8") as tmp:
        tmp.write(encoded)
    Path(tmp.name).replace(OUTPUT)
    print(OUTPUT)
