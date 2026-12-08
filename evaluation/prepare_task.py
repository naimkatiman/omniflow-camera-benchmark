"""Prepare one private Label Studio task from its final, browser-playable MP4."""
import argparse
from fractions import Fraction
import hashlib
import json
from pathlib import Path
import subprocess
from urllib.parse import quote


def inspect_video(path):
    command = ["ffprobe", "-v", "error", "-protocol_whitelist", "file", "-show_streams",
               "-show_format", "-of", "json", str(path)]
    metadata = json.loads(subprocess.check_output(command))
    videos = [s for s in metadata["streams"] if s["codec_type"] == "video"]
    if len(videos) != 1 or path.suffix.lower() != ".mp4":
        raise ValueError("Use an MP4 with exactly one video stream.")
    stream = videos[0]
    if stream["codec_name"] != "h264" or stream.get("pix_fmt") not in ("yuv420p", "yuvj420p"):
        raise ValueError("Use H.264 with an 8-bit 4:2:0 pixel format for browser playback.")
    if any(s["codec_name"] != "aac" for s in metadata["streams"] if s["codec_type"] == "audio"):
        raise ValueError("MP4 audio must be AAC. A silent clip is also supported.")
    fps = Fraction(stream["avg_frame_rate"])
    tick = Fraction(stream["time_base"])
    if fps < 1 or tick <= 0 or tick >= 1 / fps:
        raise ValueError("The video needs a defined frame rate and a precise presentation clock.")
    command = ["ffprobe", "-v", "error", "-protocol_whitelist", "file", "-select_streams", "v:0",
               "-show_frames", "-show_entries", "frame=best_effort_timestamp", "-of", "json", str(path)]
    decoded = json.loads(subprocess.check_output(command))["frames"]
    previous = -1
    for i, frame in enumerate(decoded):
        pts = int(frame["best_effort_timestamp"])
        if pts <= previous or abs(pts * tick - i / fps) > tick:
            raise ValueError("Use a constant-frame-rate video starting at zero. Prepare the same file for capture and labeling.")
        previous = pts
    if not decoded or int(decoded[0]["best_effort_timestamp"]) != 0:
        raise ValueError("No video frame starts at zero.")
    # Browsers use container duration. Reject trailing audio or an incomplete final frame.
    duration = Fraction(metadata["format"]["duration"])
    if abs(duration - len(decoded) / fps) > max(tick, Fraction(1, 1000)):
        raise ValueError("The container duration disagrees with the decoded CFR picture count.")
    return float(fps), len(decoded)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("--media-root", type=Path, required=True,
                        help="Label Studio's configured LOCAL_FILES_DOCUMENT_ROOT")
    parser.add_argument("--split", required=True, choices=["development", "held-out"])
    parser.add_argument("--out", type=Path, required=True, help="new JSON manifest outside the public repository")
    args = parser.parse_args()
    path = args.video.resolve(strict=True)
    media_root = args.media_root.resolve(strict=True)
    relative = path.relative_to(media_root)
    before = path.stat()
    fps, frame_count = inspect_video(path)
    with path.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    after = path.stat()
    if (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns):
        raise ValueError("Video changed during preparation. Run again with the final file.")
    data = {"video": "/data/local-files/?d=" + quote(relative.as_posix(), safe="/"),
            "clip_id": digest, "fps": fps, "frame_count": frame_count, "split": args.split}
    with args.out.open("x", encoding="utf-8") as out:
        json.dump([{"data": data}], out, indent=2)
        out.write("\n")
    print(f"Prepared {frame_count} frames, {fps:g} FPS, SHA-256 {digest}.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, ZeroDivisionError, subprocess.CalledProcessError) as exc:
        raise SystemExit(str(exc)) from None
