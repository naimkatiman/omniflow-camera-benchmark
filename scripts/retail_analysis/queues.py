"""Paired SimPy checkout experiments driven by an illustrative camera flow."""

import math
import random
from statistics import fmean

import simpy


SURGE_S = 15 * 60
PEAK_FACTOR = 3.0
CHECKOUT_SHARE = 0.55
SERVICE_MEAN_S = 23.0
SERVICE_LOG_SIGMA = 0.4
SEED = 704


def _workload(checkouts_per_s):
    arrivals = random.Random(SEED)
    services = random.Random(SEED + 1)
    customers = []
    if checkouts_per_s:
        at = arrivals.expovariate(checkouts_per_s)
        log_mean = math.log(SERVICE_MEAN_S) - SERVICE_LOG_SIGMA**2 / 2
        while at < SURGE_S:
            customers.append((at, services.lognormvariate(log_mean, SERVICE_LOG_SIGMA)))
            at += arrivals.expovariate(checkouts_per_s)
    return customers


def _scenario(customers, scenario_id, label, counters, holding_places, requirement):
    env = simpy.Environment()
    counter = simpy.Resource(env, capacity=counters)
    waits = []
    completed = []
    changes = []

    def visit(arrival, service_s):
        yield env.timeout(arrival)
        with counter.request() as request:
            yield request
            waits.append(env.now - arrival)
            changes.extend(((arrival, 1), (env.now, -1)))
            yield env.timeout(service_s)
            completed.append(env.now)

    for arrival, service_s in customers:
        env.process(visit(arrival, service_s))
    env.run()

    # Integrate queue and overflow person-seconds over the common demand window.
    waiting = 0
    last = queue_area = overflow_area = 0.0
    for at, change in sorted(changes + [(SURGE_S, 0)]):
        if at > SURGE_S:
            break
        duration = at - last
        queue_area += waiting * duration
        overflow_area += max(0, waiting - holding_places) * duration
        waiting += change
        last = at
    return {
        "id": scenario_id,
        "label": label,
        "counters": counters,
        "off_aisle_waiting_places": holding_places,
        "requirement": requirement,
        "arrivals": len(customers),
        "mean_wait_s": fmean(waits) if waits else 0.0,
        "p95_wait_s": sorted(waits)[math.ceil(0.95 * len(waits)) - 1] if waits else 0.0,
        "mean_queue_people": queue_area / SURGE_S,
        "corridor_queue_people": overflow_area / SURGE_S,
        "served": len(completed),
        "served_within_surge": sum(t <= SURGE_S for t in completed),
        "drain_time_s": max(0.0, env.now - SURGE_S),
    }


def compare_queues(observed_crossings: int, exposure_s: float, demand_multiplier: float = 1.0) -> dict:
    """Simulate the same arrivals and service draws through three checkout layouts."""
    if type(observed_crossings) is not int or observed_crossings < 0:
        raise ValueError("observed_crossings must be a nonnegative integer")
    if not math.isfinite(exposure_s) or exposure_s <= 0:
        raise ValueError("exposure_s must be finite and positive")
    if not math.isfinite(demand_multiplier) or demand_multiplier < 0:
        raise ValueError("demand_multiplier must be finite and nonnegative")
    crossing_rate = observed_crossings / exposure_s
    rate = crossing_rate * PEAK_FACTOR * CHECKOUT_SHARE * demand_multiplier
    customers = _workload(rate)
    return {
        "assumptions": {
            "observed_directional_crossings": observed_crossings,
            "clip_exposure_s": exposure_s,
            "observed_passages_per_min": crossing_rate * 60,
            "peak_factor": PEAK_FACTOR,
            "checkout_share": CHECKOUT_SHARE,
            "demand_multiplier": demand_multiplier,
            "checkout_arrivals_per_min": rate * 60,
            "arrival_window_s": SURGE_S,
            "arrival_process": "Poisson arrivals during a 15-minute hypothetical peak, starting empty.",
            "service_mean_s": SERVICE_MEAN_S,
            "service_log_sigma": SERVICE_LOG_SIGMA,
            "service_distribution": "Lognormal, using the store twin's synthetic checkout parameters.",
            "seed": SEED,
            "arrivals": len(customers),
            "method": (
                f"The camera recorded {observed_crossings} crossings in the selected direction over {exposure_s:g} s. "
                f"Applying a hypothetical {PEAK_FACTOR:g}x peak, {CHECKOUT_SHARE:.0%} checkout share and "
                f"{demand_multiplier:g}x demand gives {rate * 60:.2f} checkout arrivals per minute. "
                f"Each option uses the same 15-minute arrival trace (seed {SEED}) and lognormal service draws "
                f"(seed {SEED + 1}, mean {SERVICE_MEAN_S:g} s). "
                "Rerouting adds eight off-aisle waiting places and retains all shoppers and both cashiers."
            ),
            "scope": "One directional camera passage is a proxy for store entry. Conversion and peak scaling are assumptions.",
            "measurement": "Counts and overflow are time averages during the arrival window. Waits include all arrivals through final service. FIFO, no abandonment.",
        },
        "scenarios": [
            _scenario(customers, "baseline", "Keep two counters", 2, 8,
                      "Two staffed counters share one line with eight off-aisle waiting places."),
            _scenario(customers, "extra_counter", "Open a third counter", 3, 8,
                      "Requires a third cashier at an equipped till when the surge begins."),
            _scenario(customers, "redirect", "Reroute the waiting line", 2, 16,
                      "Requires eight additional marked waiting places off the aisle. Everyone uses the same two tills."),
        ],
    }
