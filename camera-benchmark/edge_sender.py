"""Send local RF-DETR person counts to a paired OmniFlow supervisor."""
import argparse
import getpass
import hashlib
import http.client
import json
import math
import re
import sys
import threading
import time
from pathlib import Path
from urllib.parse import parse_qs, urlsplit


def rectangle(value):
    try:
        left, top, right, bottom = map(float, value.split(","))
        if 0 <= left < right <= 1 and 0 <= top < bottom <= 1:
            return left, top, right, bottom
    except ValueError:
        pass
    raise argparse.ArgumentTypeError("use normalized x1,y1,x2,y2 with positive area")


def paired_endpoint(raw):
    message = "Use the HTTPS sender link containing #id=...&publisher=..."
    try:
        url = urlsplit(raw.strip())
        values = parse_qs(url.fragment, strict_parsing=True, max_num_fields=2)
        [session] = values["id"]
        [secret] = values["publisher"]
        if (url.scheme != "https" or not url.hostname or url.username is not None
                or url.password is not None or url.query
                or not re.fullmatch(r"[A-Za-z0-9_-]{1,128}", session)
                or not re.fullmatch(r"[A-Za-z0-9._~-]{1,256}", secret)):
            raise ValueError(message)
        return url.hostname, url.port or 443, f"/api/sessions/{session}/events", secret
    except (KeyError, ValueError):
        raise ValueError(message) from None


def send(endpoint, event):
    host, port, path, secret = endpoint
    connection = http.client.HTTPSConnection(host, port, timeout=5)
    try:
        started = time.perf_counter_ns()
        connection.request("POST", path, body=json.dumps(event).encode("ascii"),
                           headers={"Authorization": f"Bearer {secret}",
                                    "Content-Type": "application/json"})
        with connection.getresponse() as response:
            response.read(8192)
            return response.status, round((time.perf_counter_ns() - started) / 1_000_000, 1)
    finally:
        connection.close()


def frames(video, camera):
    """Decode continuously and retain only the newest one-second sample."""
    import av

    ready = threading.Condition()
    stop = threading.Event()
    latest = None
    error = None
    finished = False

    def decode():
        nonlocal latest, error, finished
        try:
            if camera is not None:
                stream_input = av.open("video=" + camera, format="dshow", timeout=(10, 10))
            else:
                stream_input = av.open(str(video), options={"protocol_whitelist": "file"})
            with stream_input as container:
                stream = container.streams.video[0]
                first_pts = None
                next_second = 0
                for index, frame in enumerate(container.decode(stream)):
                    if stop.is_set():
                        break
                    now = time.monotonic()
                    if index == 0:
                        started, wall = now, time.time()
                        first_pts = frame.time
                    if first_pts is not None and frame.time is not None:
                        elapsed = float(frame.time - first_pts)
                    elif camera is not None:
                        elapsed = now - started
                    elif stream.average_rate:
                        elapsed = index / float(stream.average_rate)
                    else:
                        raise ValueError("Recording needs timestamps or a frame rate.")
                    if elapsed < next_second:
                        continue
                    next_second = math.floor(elapsed) + 1
                    captured = started + elapsed
                    if camera is None and stop.wait(max(0, captured - now)):
                        break
                    if camera is not None:
                        captured = min(now, captured)
                    if time.monotonic() - captured > 1:
                        continue
                    observed = round((wall + captured - started) * 1000)
                    with ready:
                        latest = frame, observed, round(elapsed * 1000)
                        ready.notify()
        except Exception as exc:
            error = exc
        finally:
            with ready:
                finished = True
                ready.notify()

    worker = threading.Thread(target=decode, daemon=True)
    worker.start()
    try:
        while True:
            with ready:
                if not ready.wait_for(lambda: latest is not None or finished, timeout=12):
                    raise RuntimeError("No fresh video frame arrived for 12 seconds.")
                if latest is None:
                    if error:
                        raise RuntimeError(f"Video capture failed ({type(error).__name__}).") from None
                    return
                sample, latest = latest, None
            if time.time() * 1000 - sample[1] <= 1250:
                yield sample
    finally:
        stop.set()
        worker.join(timeout=1)


def counts(model, frame, zones):
    predictions = model.predict(frame.to_ndarray(format="rgb24"), threshold=0.5)
    totals = [0, 0]
    for category, (left, _, right, bottom) in zip(predictions.class_id, predictions.xyxy, strict=True):
        if category != 1:
            continue
        x, y = (left + right) / (2 * frame.width), bottom / frame.height
        for index, (x1, y1, x2, y2) in enumerate(zones):
            if x1 <= x and (x < x2 or x == x2 == 1) and y1 <= y and (y < y2 or y == y2 == 1):
                totals[index] += 1
                break
    return totals


def main():
    parser = argparse.ArgumentParser(description=__doc__,
        epilog="Keep the edge clock synchronized. Omit --pair-url to paste the private sender link at a hidden prompt.")
    parser.add_argument("--pair-url", help="HTTPS pairing URL; passing it here can expose it in shell history")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--video", type=Path, help="local video recording")
    source.add_argument("--camera", help="Windows DirectShow camera name, e.g. Integrated Camera")
    parser.add_argument("--queue-zone", type=rectangle, required=True, metavar="X1,Y1,X2,Y2")
    parser.add_argument("--passage-zone", type=rectangle, required=True, metavar="X1,Y1,X2,Y2")
    parser.add_argument("--network", choices=("unspecified", "5g-reported"), default="unspecified",
                        help="operator-reported network, never inferred")
    args = parser.parse_args()
    q, p = args.queue_zone, args.passage_zone
    if max(q[0], p[0]) < min(q[2], p[2]) and max(q[1], p[1]) < min(q[3], p[3]):
        parser.error("queue and passage rectangles must not overlap")
    if args.video is not None and not args.video.is_file():
        parser.error("choose a local video file")
    if args.camera is not None and (sys.platform != "win32" or not args.camera.strip()):
        parser.error("--camera needs a Windows DirectShow device name")
    raw = args.pair_url
    if raw is None:
        raw = getpass.getpass("Sender pairing URL: ") if sys.stdin.isatty() else sys.stdin.readline()
    endpoint = paired_endpoint(raw)
    clip_id = None
    if args.video is not None:
        with args.video.open("rb") as source_file:
            clip_id = hashlib.file_digest(source_file, "sha256").hexdigest()

    import torch
    from rfdetr import RFDETRNano
    torch.set_num_threads(4)
    model = RFDETRNano(device="cpu")
    source_name = "recording" if args.video is not None else "camera"
    seq = time.time_ns() // 1_000_000
    rtt = None
    delivered = 0
    print(f"Sampling {source_name} once per second with RF-DETR Nano person detections (confidence >= 0.50).", flush=True)
    samples = frames(args.video, args.camera)
    try:
        with torch.inference_mode():
            for frame, observed, media_time_ms in samples:
                queue, passage = counts(model, frame, (q, p))
                if time.time() * 1000 - observed > 9000:
                    print("Skipped a stale observation.", flush=True)
                    continue
                event = dict(seq=seq, observedAt=observed, queueCount=queue, passageCount=passage,
                             source=source_name, network=args.network, priorRttMs=rtt)
                if clip_id is not None:
                    event.update(clipId=clip_id, mediaTimeMs=media_time_ms)
                seq += 1
                try:
                    status, latency = send(endpoint, event)
                except (OSError, http.client.HTTPException):
                    print("Uplink failed. Trying the next fresh sample.", file=sys.stderr, flush=True)
                    continue
                if 200 <= status < 300:
                    delivered += 1
                    rtt = latency
                    print(f"Queue {queue}, passage {passage}, request RTT {rtt} ms.", flush=True)
                elif status == 429 or status >= 500:
                    print(f"Uplink returned HTTP {status}. Skipped sample.", file=sys.stderr, flush=True)
                else:
                    raise RuntimeError(f"Uplink rejected the sample (HTTP {status}). Check pairing and clock.")
    finally:
        samples.close()
    if not delivered:
        raise RuntimeError("No observations reached the supervisor.")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
    except (ValueError, RuntimeError) as exc:
        sys.exit(str(exc))
