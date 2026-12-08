"""Per-region colour check for the cook loop.

usage:
  python scripts/color-check.py reference.png render.png
      Splits both images into the same 4 by 4 grid and prints, for saturation and
      for brightness, the mean difference over the cells and the worst cell
      (render minus reference, in points on a 0 to 100 scale).
  python scripts/color-check.py --stats render.png
      Prints mean saturation, mean brightness and the share of near-grey pixels
      for one image, so "too grey" is a number instead of an impression.

Saturation and brightness are HSV S and V. A pixel is near-grey when it has
almost no colour and is neither close to white nor close to black: the muddy
middle that the art direction rules out. White walls and ink lines are counted
separately, because a bright white model is the intended look, not a fault.
Needs Pillow and NumPy.
"""
from __future__ import annotations

import sys

import numpy as np
from PIL import Image

GRID = 4
# Long edge the image is reduced to before measuring. Regional means do not need more, and it keeps both images comparable.
WORK_EDGE = 960
NEUTRAL_BELOW_S = 0.10
WHITE_FROM_V = 0.90
DARK_BELOW_V = 0.20


def load_sv(path: str) -> tuple[np.ndarray, np.ndarray]:
    """Returns HSV saturation and value as float arrays in 0..1."""
    with Image.open(path) as source:
        image = source.convert("RGB")
    scale = WORK_EDGE / max(image.size)
    if scale < 1:
        image = image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))), Image.Resampling.BOX)
    rgb = np.asarray(image, dtype=np.float64) / 255.0
    high = rgb.max(axis=2)
    low = rgb.min(axis=2)
    saturation = np.divide(high - low, high, out=np.zeros_like(high), where=high > 0)
    return saturation, high


def cell_means(channel: np.ndarray) -> np.ndarray:
    """Mean of the channel in each cell of the grid, as a GRID by GRID array in points (0..100)."""
    rows = np.array_split(np.arange(channel.shape[0]), GRID)
    cols = np.array_split(np.arange(channel.shape[1]), GRID)
    means = [[channel[r[0] : r[-1] + 1, c[0] : c[-1] + 1].mean() for c in cols] for r in rows]
    return np.array(means) * 100.0


def describe_delta(name: str, delta: np.ndarray) -> None:
    worst = np.unravel_index(np.abs(delta).argmax(), delta.shape)
    print(
        f"{name}: mean delta {delta.mean():+.1f}, mean absolute delta {np.abs(delta).mean():.1f}, "
        f"worst cell row {worst[0] + 1} column {worst[1] + 1} at {delta[worst]:+.1f}"
    )


def print_grid(title: str, grid: np.ndarray) -> None:
    print(title)
    for row in grid:
        print("  " + "  ".join(f"{value:+6.1f}" for value in row))


def compare(reference_path: str, render_path: str) -> None:
    ref_s, ref_v = load_sv(reference_path)
    out_s, out_v = load_sv(render_path)
    delta_s = cell_means(out_s) - cell_means(ref_s)
    delta_v = cell_means(out_v) - cell_means(ref_v)
    print(f"reference {reference_path}")
    print(f"render    {render_path}")
    print(f"render minus reference on a {GRID}x{GRID} grid, points of 100")
    describe_delta("saturation", delta_s)
    describe_delta("brightness", delta_v)
    print_grid("saturation delta by cell", delta_s)
    print_grid("brightness delta by cell", delta_v)


def stats(path: str) -> None:
    saturation, value = load_sv(path)
    neutral = saturation < NEUTRAL_BELOW_S
    near_grey = neutral & (value >= DARK_BELOW_V) & (value < WHITE_FROM_V)
    near_white = neutral & (value >= WHITE_FROM_V)
    dark = value < DARK_BELOW_V
    print(f"image {path}")
    print(f"mean saturation {saturation.mean() * 100:.1f}")
    print(f"mean brightness {value.mean() * 100:.1f}")
    print(f"near-grey share {near_grey.mean() * 100:.1f}%  (saturation under {NEUTRAL_BELOW_S * 100:.0f}, brightness {DARK_BELOW_V * 100:.0f} to {WHITE_FROM_V * 100:.0f})")
    print(f"near-white share {near_white.mean() * 100:.1f}%  (saturation under {NEUTRAL_BELOW_S * 100:.0f}, brightness {WHITE_FROM_V * 100:.0f} and up)")
    print(f"dark share {dark.mean() * 100:.1f}%  (brightness under {DARK_BELOW_V * 100:.0f})")
    print(f"coloured share {(~neutral & ~dark).mean() * 100:.1f}%")


def main(argv: list[str]) -> int:
    try:
        if len(argv) == 2 and argv[0] == "--stats":
            stats(argv[1])
        elif len(argv) == 2 and not argv[0].startswith("--"):
            compare(argv[0], argv[1])
        else:
            print(__doc__.strip().split("\n\n")[1], file=sys.stderr)
            return 2
    except (OSError, ValueError) as error:
        print(f"color-check: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
