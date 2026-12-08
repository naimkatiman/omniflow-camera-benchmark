"""Simulate passers walking around a hypothetical stationary checkout queue."""

import math
import random

import jupedsim as jps
import pandas as pd
import pedpy
from shapely.geometry import box


def simulate_corridor(queue_people: float, seed: int) -> dict:
    """Use SimPy's mean queue spill as a static footprint for a paired cohort."""
    if not math.isfinite(queue_people) or queue_people < 0:
        raise ValueError("queue_people must be a finite, nonnegative count")

    # Each overflow customer occupies 0.5 m² along a four-metre checkout frontage.
    # The layout reserves 1 m for passing. Additional spill beyond the cap is unmodelled.
    depth = min(3.0, queue_people * 0.5 / 4.0)
    corridor = box(0, 0, 20, 4)
    if depth > 0:
        corridor = corridor.difference(box(8, 0, 12, depth))
    sim = jps.Simulation(model=jps.CollisionFreeSpeedModel(), geometry=corridor, dt=0.01)
    exit_id = sim.add_exit_stage(box(18.5, 0.1, 19.8, 3.9))
    journey_id = sim.add_journey(jps.JourneyDescription([exit_id]))

    rng = random.Random(seed)
    for row in range(4):
        for col in range(6):
            sim.add_agent(jps.CollisionFreeSpeedModelAgentParameters(
                journey_id=journey_id,
                stage_id=exit_id,
                position=(0.8 + col * 0.85, 0.5 + row),
                radius=0.2,
                desired_speed=rng.uniform(1.1, 1.5),
            ))
    total = sim.agent_count()
    # A common 45 s observation window includes the empty period after the last exit.
    sample_hz = 10
    frames = 45 * sample_hz
    records = []
    for frame in range(frames):
        if sim.agent_count() == 0:
            break
        records.extend((agent.id, frame, *agent.position) for agent in sim.agents())
        sim.iterate(10)

    trajectory = pedpy.TrajectoryData(
        data=pd.DataFrame(records, columns=["id", "frame", "x", "y"]), frame_rate=sample_hz
    )
    area = pedpy.MeasurementArea(box(8, depth, 12, 4))
    density = pedpy.compute_classic_density(traj_data=trajectory, measurement_area=area)
    density = density.reindex(range(frames), fill_value=0)
    speeds = pedpy.compute_individual_speed(traj_data=trajectory, frame_step=2)
    samples_in_area = trajectory.data.loc[trajectory.data["point"].map(area.polygon.contains)]
    local_speeds = samples_in_area.merge(speeds, on=["id", "frame"])["speed"]
    if local_speeds.empty:
        raise RuntimeError("No corridor speed samples in the measurement area")
    line = pedpy.MeasurementLine([(12, depth), (12, 4)])
    _, crossings = pedpy.compute_n_t(traj_data=trajectory, measurement_line=line)
    return {
        "clear_width_m": round(4.0 - depth, 4),
        "mean_speed_m_s": round(float(local_speeds.mean()), 5),
        "mean_density_p_m2": round(float(density["density"].mean()), 5),
        "completed_walkers": total - sim.agent_count(),
        "total_walkers": total,
        "passage_crossings": len(crossings),
        "last_crossing_s": float(crossings["frame"].max()) / sample_hz if len(crossings) else None,
        "observation_s": 45,
        "measurement_bounds_m": [8, round(depth, 4), 12, 4],
        "overflow_beyond_footprint_people": round(max(0.0, queue_people - 24.0), 4),
    }
