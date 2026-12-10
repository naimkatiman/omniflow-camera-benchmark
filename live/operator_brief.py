"""Explain one timestamped OmniFlow observation using the operator's OpenRouter account."""
import getpass
import http.client
import json
import os
import re
import sys
from datetime import datetime, timezone
from urllib.parse import parse_qs, urlsplit


RELAY = "omniflow-live-uplink.m-naim.workers.dev"
MODEL = "openai/gpt-4.1-nano"


def json_request(host, path, token, data=None):
    connection = http.client.HTTPSConnection(host, timeout=15)
    try:
        headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
        connection.request("GET" if data is None else "POST", path,
                           body=None if data is None else json.dumps(data), headers=headers)
        response = connection.getresponse()
        if response.status != 200:
            raise ValueError(f"{host} returned HTTP {response.status}.")
        return json.load(response)
    finally:
        connection.close()


def snapshot(link):
    url = urlsplit(link.strip())
    fields = parse_qs(url.fragment)
    if (url.scheme != "https" or url.netloc != RELAY or url.query or
            set(fields) != {"id", "viewer"} or
            any(len(v) != 1 or not re.fullmatch("[0-9a-f]{64}", v[0]) for v in fields.values())):
        raise ValueError("Use the private supervisor link from the live trial.")
    return json_request(RELAY, "/api/sessions/" + fields["id"][0], fields["viewer"][0])


def explain(state):
    event = state["event"]
    if not event or state["status"] == "stale":
        return "No fresh observation. Check the sender and the floor."
    if state.get("decision"):
        return "The supervisor already reviewed this alert. See the decision in the console."
    observed = datetime.fromtimestamp(event["observedAt"] / 1000, timezone.utc)
    facts = dict(source=event["source"], relayStatus=state["status"],
                 queueZonePeople=event["queueCount"], passageZonePeople=event["passageCount"])
    token = os.environ.get("OPENROUTER_API_KEY") or getpass.getpass("OpenRouter key (hidden): ")
    response = json_request("openrouter.ai", "/api/v1/chat/completions", token, {
        "model": MODEL, "temperature": 0, "max_tokens": 140,
        "messages": [
            {"role": "system", "content": (
                "Brief a retail floor supervisor in two short sentences about this snapshot. "
                "Name its source (camera, recording or benchmark replay) and both zone counts. "
                "These are detections in zones; a queue, cause or obstruction needs a floor check. "
                "Suggest what to verify on site. Never claim a network type or issue a staff decision."
            )},
            {"role": "user", "content": json.dumps(facts)},
        ],
    })
    choices = response.get("choices") or []
    if not choices or not choices[0].get("message", {}).get("content"):
        raise ValueError("OpenRouter returned no explanation. Use the supervisor console.")
    text = choices[0]["message"]["content"].strip()
    return (f"Snapshot at {observed:%Y-%m-%d %H:%M:%S UTC} | {facts['source']} | "
            f"checkout {facts['queueZonePeople']}, passage {facts['passageZonePeople']}\n"
            f"AI note ({response.get('model', MODEL)}): {text}\n"
            "Check the current supervisor screen before acting.")


if __name__ == "__main__":
    try:
        print(explain(snapshot(getpass.getpass("Private supervisor link (hidden): "))))
    except (ValueError, OSError, http.client.HTTPException, EOFError) as exc:
        sys.exit(f"AI brief unavailable. {exc}")
