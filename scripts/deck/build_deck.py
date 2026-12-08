"""Builds the OmniFlow submission deck (v2, picture-led) from two inputs: facts.json and shots/.

    python -I scripts/deck/build_deck.py                 build, check, write the deck and a report
    python -I scripts/deck/build_deck.py --check-only    run every check, write nothing
    python -I scripts/deck/build_deck.py --stamp-shots   after re-reading numbers off replaced shots

The build stops (exit 1, nothing written) when a slide breaks a rule: a picture under 60 percent of the
slide, more than 35 words (20 on the title), a headline over eight words, a number that is not a fact in
facts.json, a caveat of the previous deck missing from the notes, a text box that Arial Bold would overflow,
a colour outside the palette, an em dash. See README.md in this folder.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_LINE
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
DEFAULT_OUT = REPO / ".tmp" / "scratch" / "proof" / "out" / "OmniFlow_Festive_Retail_Submission_v2.pptx"
PJS_WOFF2 = REPO / "node_modules" / "@fontsource-variable" / "plus-jakarta-sans" / "files" / "plus-jakarta-sans-latin-wght-normal.woff2"

# ---------------------------------------------------------------------------------------------------------
# Identity, copied from src/theme/tokens.ts. Nothing else may be used as a colour.
# ---------------------------------------------------------------------------------------------------------
PAPER, INK, INK_SOFT, INK_FAINT = "F4F5F7", "14171C", "5B6472", "9AA2AE"
LINE, CARD, SYSTEM, SYSTEM_SOFT = "DDE1E6", "FFFFFF", "2F5BEA", "E8EDFD"
PALETTE = {PAPER, INK, INK_SOFT, INK_FAINT, LINE, CARD, SYSTEM, SYSTEM_SOFT}
RADIUS_CARD_IN = 16 / 1920 * 13.333  # the twin's 16 px card radius at 1920 px across

# Slide and grid, inches.
SW, SH = 13.333, 7.5
M = 0.28
PIC_X, PIC_Y, PIC_W = M, 1.18, 10.45
PIC_H = PIC_W * 9 / 16
RAIL_X = PIC_X + PIC_W + 0.18
RAIL_W = SW - M - RAIL_X
FOOT_Y = 7.14
HEAD_MAX_W = 8.85  # the provenance pill sits to the right of this

LIMIT_WORDS, LIMIT_WORDS_TITLE, LIMIT_HEADLINE, LIMIT_LABELS, MIN_PICTURE_SHARE = 35, 20, 8, 3, 0.60
LABEL_PAD = 0.17
FIT_SLACK = 1.06  # every line must fit with 6 percent to spare in the widest face
LINE_PITCH = 1.2  # exact line spacing as a multiple of the font size, the same in any face

NUMBER_WORDS = {"two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9,
                "ten": 10, "eleven": 11, "twelve": 12, "sixteen": 16}
TERMS_WITH_DIGITS = {"5G", "4G", "3D"}  # names, not numbers

# ---------------------------------------------------------------------------------------------------------
# The ten slides. Headlines live here; every label and number comes from facts.json through {fact_id}.
# Filters: {id|clock} 53 -> 0:53, {id|minsec} 293 -> 4 min 53 sec, {id|rm} 96 -> RM96,
# {id|head:2} and {id|tail:2} the first two words of a sentence and the rest (a chosen line break).
# ---------------------------------------------------------------------------------------------------------
SLIDES: list[dict] = [
    {
        "n": 1, "step": "Title", "kind": "title", "shot": "01-title-store.png", "pill": "sim",
        "headline": "{tagline}",
        "say": [
            "{carried:1:notes:0}",
            "OmniFlow watches one store through a festive sale and helps the floor team act before queues block the walkway.",
        ],
        "picture": [
            "The running 3D store twin at the sale peak: four zones with count over limit, the store gauge at the entrance, the five-stage rail on the left. A capture of the real engine.",
            "Do not promise less congestion. The product clears the walkway and shortens waits; in the reviewed runs total time over zone capacity was level (docs/DECK_COVERAGE.md, review finding 1).",
        ],
    },
    {
        "n": 2, "step": "Problem", "kind": "labels", "shot": "02-journey.png", "pill": "sim",
        "headline": "One shopping trip. Five operational problems.",
        "number_words": {"five": "stages"},
        "labels": ["{stage_names}", "{claim_one_screen}", "{claim_zone_state}"],
        "say": [
            "{carried:2:slide_text:0}",
            "{carried:2:slide_text:6}",
        ],
        "picture": [
            "The same store a moment into the peak, closer in: the rail on the left carries the five stages, each with a live state badge; every zone has a count over its limit.",
            "The fitting gauge shows free rooms and people waiting, not count over capacity (docs/DECK_COVERAGE.md:7).",
        ],
    },
    {
        "n": 3, "step": "Entrance", "kind": "number", "shot": "03-entrance.png", "pill": "sim",
        "headline": "Know the crowd before it becomes a problem",
        "number": "{entrance_forecast}", "predicted": True,
        "caption": ["forecast inside the store", "in {forecast_horizon_min} minutes"],
        "soft": ["{entrance_inside} of {store_capacity} inside now"],
        "say": [
            "{carried:3:slide_text:0}",
            "The counter at the door gives people in and out each minute. The manager sees the count now and the forecast five minutes ahead, drawn dashed with a band because it is a prediction.",
        ],
        "picture": [
            "Entrance card: {entrance_inside} of {store_capacity} inside, {entrance_in_per_min} in and {entrance_out_per_min} out a minute, forecast {entrance_forecast} in five minutes with a band of {entrance_band}.",
            "This still reads Clear: no early warning is on screen. With a manager deciding by hand the alert is never raised at seed 7; with the engine deciding it arrives at the peak (docs/DECK_COVERAGE.md, review finding 2). Say the forecast is shown. Do not say the warning came early.",
            "Prepare for peak opens counter 3 and posts an attendant; nothing in the product reviews entry flow.",
        ],
    },
    {
        "n": 4, "step": "Sale floor", "kind": "labels", "shot": "04-sale-floor.png", "pill": "sim",
        "headline": "Make crowded sale areas easier to shop",
        "labels": ["{claim_heat}", "{claim_sign}", "{claim_sign_guard}"],
        "say": [
            "{carried:4:slide_text:0}",
            "When zone A is over its limit and zone B has the same sale, a customer sign and floor arrows offer the quieter zone. Nobody is forced: {sign_follow_share} of shoppers heading for zone A follow it in the model.",
        ],
        "picture": [
            "Zone A with heat under the racks, the sign card on the left, blue arrows on the floor towards zone B.",
            "The sign does not bring zone A inside its limit. In this still zone A is at {zone_a_now} of {zone_a_limit} with the sign on, and the card forecasts {sign_forecast_with} with the sign against {sign_forecast_without} without (docs/DECK_COVERAGE.md:10 and review finding 1).",
        ],
    },
    {
        "n": 5, "step": "Fitting rooms", "kind": "labels", "shot": "05-fitting-rooms.png", "pill": "sim",
        "headline": "Reduce waiting at fitting rooms",
        "labels": ["{claim_no_cameras}", "{fit_queue} waiting, {fit_free} of {fit_rooms} rooms free", "{claim_attendant}"],
        "say": [
            "{carried:5:slide_text:0}",
            "Each room is free, busy or waiting for a reset. An attendant checks a room before the next shopper is sent to it.",
        ],
        "picture": [
            "Eight rooms, all busy, one waiting for a reset, {fit_queue} people in the lane and an attendant (blue) on post.",
            "This still shows eight busy rooms, so the slide's own problem (people queueing beside rooms that are vacant or not ready) is not on screen (docs/DECK_COVERAGE.md:11).",
            "The engine counts the lane outside the rooms with a sensor node named cam-C (src/sim/layout.ts:126). Nothing looks inside a room.",
        ],
    },
    {
        "n": 6, "step": "Checkout", "kind": "number", "shot": "06-checkout.png", "pill": "sim",
        "headline": "Prevent checkout congestion from spreading",
        "number": "{checkout_reorganise_s|clock}", "predicted": True,
        "caption": ["{claim_relay|head:2}", "{claim_relay|tail:2}"],
        "soft": ["{claim_forecast_simulated}"],
        "say": [
            "{carried:6:slide_text:0}",
            "Say it this way: re-laying the queue clears the walkway, counter 3 cuts the wait (docs/DECK_COVERAGE.md, review finding 4).",
        ],
        "picture": [
            "The queue has left the checkout zone and stands in the walkway (red hatch, 0.0 m clear). The card on the right scores three options and recommends Reorganise queue.",
            "CHECK BEFORE SUBMISSION. The card in this still reads 0:53 for Reorganise queue and 5:00 for both Open counter 3 and Do nothing. The previous deck quoted {checkout_counter3_s|minsec} and {checkout_no_action_s|minsec}. The engine has changed since; the lead re-measures all three (facts.json, group checkout_forecast).",
        ],
    },
    {
        "n": 7, "step": "Staff", "kind": "labels", "shot": "07-staff-task.png", "pill": "sim",
        "headline": "Move the right staff to the right task",
        "labels": ["{claim_cashier}", "{claim_accept}", "{claim_same_workforce}"],
        "say": [
            "{carried:7:slide_text:0}",
            "A task goes to the nearest free member of staff with the right skill, lands on their phone, and the route is drawn on the floor. Staff go back when the queue is short.",
        ],
        "picture": [
            "The staff phone with the task Open counter 3 for a cashier-trained member of staff, an Accept button, and the dispatch route across the store. The pool is {staff_pool} staff.",
            "This still shows counter 3 because the capture script overrides the engine's recommendation; with the engine deciding, counter 3 opens through Prepare for peak (docs/DECK_COVERAGE.md, review finding 4).",
            "Workload and breaks are not modelled, and mark ready happens by itself after a few seconds (docs/DECK_COVERAGE.md:13).",
        ],
    },
    {
        "n": 8, "step": "How it works", "kind": "labels", "shot": "08-link.png", "pill": "sim",
        "headline": "How it works: counts in, decisions out",
        "labels": ["Counts, not video: {counts_mb} MB against {video_mb} MB", "{claim_uncertain}", "{claim_delay_assumed}"],
        "say": [
            "{carried:8:slide_text:0}",
            "Sensors send counts, not video. One engine forecasts, compares the feasible actions, sends a staff task and checks the outcome. When the link is late or lost the screen says so instead of showing an old number.",
        ],
        "picture": [
            "The link panel with four simulated profiles, and the store thirty seconds after the link was cut: every gauge reads Uncertain with a dash for the count.",
            "Present this as stale-data handling and small payloads, not as a 5G result. At seed 7 the 5G and 4G profiles give identical results (docs/DECK_COVERAGE.md, review finding 7).",
            "Verified on an incident card means two minutes have passed since the action, not that the action worked (review finding 3).",
        ],
    },
    {
        "n": 9, "step": "Business value", "kind": "number", "shot": "09-compare.png", "pill": "sim",
        "headline": "What eight avoided paid hours could be worth",
        "number_words": {"eight": "avoided_hours"},
        "number": "{saving_per_day|rm}", "predicted": False,
        "caption": ["{claim_hypothetical}", "", "{avoided_hours} staff-hours at {hourly_cost|rm} an hour"],
        "soft": ["{claim_not_simulated}"],
        "say": [
            "{carried:9:slide_text:0}",
            "The picture is what the same staff deliver in simulation when they are moved in time. The ringgit figure is a separate scheduling example, not an output of the model.",
        ],
        "picture": [
            "Two runs of the same seed side by side, baseline and OmniFlow, with the same shoppers and the same staff. The panel says Simulated and Predicted, not measured.",
            "CHECK BEFORE SUBMISSION. The percentages in the picture move with the engine: three captures of this panel made on 8 December read differently (the r03 still here, and files 06 and 09 in the proof folder). Quote only what the final capture shows.",
            "The panel shows the three measures that improve. Time over zone capacity does not (review finding 1).",
        ],
    },
    {
        "n": 10, "step": "What was built and tested", "kind": "evidence", "pill": None,
        "shots": ["10-codebuddy-fix.png", "10-codebuddy-measures.png"],
        "headline": "What we built and tested",
        "links": ["url_twin", "url_concourse", "url_console", "url_evidence", "url_analysis", "url_trial"],
        "thumbs": {"url_twin": "link-twin.png", "url_concourse": "link-concourse.png", "url_console": "link-console.png",
                   "url_evidence": "link-evidence.png", "url_analysis": "link-analysis.png", "url_trial": "link-trial.png"},
        "measured": "{uplink_samples} {claim_uplink}",
        "say": [
            "{carried:10:slide_text:0}",
            "{carried:10:slide_text:1}",
            "Every tile on the right opens a live page.",
        ],
        "picture": [
            "Two screenshots of the Tencent CodeBuddy panel in its desktop session, cropped to the panel and not retouched (crop boxes in scripts/deck/shots/manifest.json).",
            "Left, proof file 04: the prompt asking for one scoped fix and CodeBuddy's reply, a {codebuddy_timeout_s}-second timeout on the comparison test only, all {codebuddy_seeds} seeds and the assertions kept.",
            "Right, proof file 05: CodeBuddy adds the More measures block to the compare panel (time over capacity, shoppers served, staff-hours).",
            "Also in the proof folder: the review prompt (01, 02), a queue forecast rewrite (07) with a parity check that passed 528 threshold and 28 snapshot comparisons (08).",
        ],
    },
]


# ---------------------------------------------------------------------------------------------------------
# Facts
# ---------------------------------------------------------------------------------------------------------
STATUSES = ("verified", "carried", "carried, lead re-measures")


class BuildError(Exception):
    pass


def load_facts(path: Path) -> dict:
    data = json.loads(path.read_text(encoding="utf-8"))
    problems = []
    for fid, f in data["facts"].items():
        for key in ("value", "source", "status"):
            if key not in f:
                problems.append(f"fact {fid}: missing {key}")
        if f.get("status") not in STATUSES:
            problems.append(f"fact {fid}: status must be one of {STATUSES}")
        if f.get("status") == "verified" and not f.get("check"):
            problems.append(f"fact {fid}: verified needs a check saying how")
    if problems:
        raise BuildError("facts.json: " + "; ".join(problems))
    return data


def fmt_value(v) -> str:
    if isinstance(v, float):
        return f"{v:g}"
    return str(v)


def apply_filter(v, flt: str | None, arg: str | None = None) -> str:
    if flt is None:
        return fmt_value(v)
    if flt in ("head", "tail"):  # the first N words of a sentence, or the rest: one fact over two lines
        words, n = str(v).split(), int(arg or 0)
        if not 0 < n < len(words):
            raise BuildError(f"filter {flt}:{arg} does not split {v!r}")
        return " ".join(words[:n] if flt == "head" else words[n:])
    if flt == "clock":
        return f"{int(v) // 60}:{int(v) % 60:02d}"
    if flt == "minsec":
        return f"{int(v) // 60} min {int(v) % 60} sec"
    if flt == "rm":
        return f"RM{fmt_value(v)}"
    raise BuildError(f"unknown filter {flt}")


PLACEHOLDER = re.compile(r"\{([a-z0-9_]+)(?:\|([a-z]+)(?::(\d+))?)?\}")
CARRIED_REF = re.compile(r"\{carried:(\d+):(notes|slide_text):(\d+)\}")


class Facts:
    def __init__(self, data: dict):
        self.data = data
        self.facts = data["facts"]

    def render(self, template: str, used: set[str] | None = None) -> str:
        def carried(m: re.Match) -> str:
            return self.render(self.data["carried"][m.group(1)][m.group(2)][int(m.group(3))], used)

        def one(m: re.Match) -> str:
            fid = m.group(1)
            if fid not in self.facts:
                raise BuildError(f"template uses {{{fid}}}, which is not a fact in facts.json: {template!r}")
            if used is not None:
                used.add(fid)
            return apply_filter(self.facts[fid]["value"], m.group(2), m.group(3))

        return PLACEHOLDER.sub(one, CARRIED_REF.sub(carried, template))

    def literal_numbers(self, template: str, number_words: dict[str, str]) -> list[str]:
        """Numbers typed straight into a slide template instead of coming from a fact."""
        bare = PLACEHOLDER.sub(" ", template)
        bad = []
        for token in re.findall(r"[A-Za-z0-9][A-Za-z0-9.,:'-]*", bare):
            core = token.strip(".,:'")
            if core in TERMS_WITH_DIGITS:
                continue
            if any(ch.isdigit() for ch in core):
                bad.append(core)
            for part in core.lower().split("-"):
                if part in NUMBER_WORDS:
                    fid = number_words.get(part)
                    if fid is None or self.facts.get(fid, {}).get("value") != NUMBER_WORDS[part]:
                        bad.append(core)
        return bad


# ---------------------------------------------------------------------------------------------------------
# Text metrics: Arial Bold is the fallback the boxes must survive; Plus Jakarta Sans is the intended face.
# ---------------------------------------------------------------------------------------------------------
class Metrics:
    def __init__(self) -> None:
        self.faces: dict[tuple[str, bool], object] = {}
        self.names: list[str] = []
        fonts = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
        for bold, fname in ((False, "arial.ttf"), (True, "arialbd.ttf")):
            p = fonts / fname
            if p.exists():
                self.faces[("arial", bold)] = ImageFont.truetype(str(p), 200)
        if ("arial", True) in self.faces:
            self.names.append("Arial")
        self.pjs: dict[bool, tuple[dict, object, int]] = {}
        try:
            from fontTools.ttLib import TTFont
            from fontTools.varLib import instancer

            for bold, wght in ((False, 500), (True, 700)):
                f = instancer.instantiateVariableFont(TTFont(str(PJS_WOFF2)), {"wght": wght})
                self.pjs[bold] = (f.getBestCmap(), f["hmtx"], f["head"].unitsPerEm)
            self.names.append("Plus Jakarta Sans (from node_modules)")
        except Exception as exc:  # the face is optional for measuring; Arial with a margin stands in
            self.pjs_error = f"{type(exc).__name__}: {exc}"
        if not self.names:
            raise BuildError("no font found to measure text with (need Arial in the Windows fonts folder)")

    def width(self, text: str, pt: float, bold: bool) -> float:
        """Widest plausible width of one line, in inches."""
        widths = []
        arial = self.faces.get(("arial", bold))
        if arial is not None:
            widths.append(arial.getlength(text) / 200 * pt / 72)
        if bold in self.pjs:
            cmap, hmtx, upm = self.pjs[bold]
            units = 0.0
            for ch in text:
                g = cmap.get(ord(ch))
                units += hmtx[g][0] if g else upm * 0.62
            widths.append(units / upm * pt / 72)
        elif widths:
            widths.append(widths[0] * 1.10)
        return max(widths)

    def wrap(self, text: str, max_w: float, pt: float, bold: bool) -> list[str]:
        lines: list[str] = []
        cur = ""
        for word in text.split():
            trial = f"{cur} {word}".strip()
            if cur and self.width(trial, pt, bold) * FIT_SLACK > max_w:
                lines.append(cur)
                cur = word
            else:
                cur = trial
        if cur:
            lines.append(cur)
        return self._balance(text.split(), len(lines), max_w, pt, bold) or lines

    def _balance(self, words: list[str], k: int, max_w: float, pt: float, bold: bool) -> list[str] | None:
        """Same number of lines as the greedy wrap, but with the longest line as short as it can be."""
        if k <= 1 or len(words) > 14:
            return None
        best: tuple[tuple[float, float], list[str]] | None = None

        def walk(start: int, left: int, acc: list[str], widths: list[float]) -> None:
            nonlocal best
            if left == 1:
                line = " ".join(words[start:])
                w = self.width(line, pt, bold) * FIT_SLACK
                if w <= max_w:
                    ws = widths + [w]
                    # Shortest block first, in steps of a tenth of an inch so that two near-equal blocks are
                    # decided by the second term: the least ragged one, which keeps a lone first word away.
                    key = (round(max(ws) / 0.1), sum((max(ws) - x) ** 2 for x in ws))
                    if best is None or key < best[0]:
                        best = (key, acc + [line])
                return
            for end in range(start + 1, len(words) - left + 2):
                line = " ".join(words[start:end])
                w = self.width(line, pt, bold) * FIT_SLACK
                if w > max_w:
                    break
                walk(end, left - 1, acc + [line], widths + [w])

        walk(0, k, [], [])
        return best[1] if best else None


# ---------------------------------------------------------------------------------------------------------
# Drawing helpers. Every visible text goes through text(), which records it for the checks.
# ---------------------------------------------------------------------------------------------------------
@dataclass
class TextRec:
    role: str
    lines: list[str]
    pt: float
    bold: bool
    x: float
    y: float
    w: float
    h: float


@dataclass
class SlideRec:
    n: int
    step: str
    headline: str = ""
    texts: list[TextRec] = field(default_factory=list)
    boxes: list[tuple[str, float, float, float, float]] = field(default_factory=list)
    picture_area: float = 0.0
    pictures: list[str] = field(default_factory=list)
    labels: int = 0
    big_numbers: int = 0
    used: set[str] = field(default_factory=set)
    links: list[tuple[str, str]] = field(default_factory=list)
    notes: str = ""

    @property
    def words(self) -> int:
        return sum(len(" ".join(t.lines).split()) for t in self.texts)


def rgb(hex6: str) -> RGBColor:
    if hex6 not in PALETTE:
        raise BuildError(f"colour #{hex6} is not in the palette")
    return RGBColor.from_string(hex6)


def mark_png(px: int = 384) -> io.BytesIO:
    """The ring mark of public/favicon.svg, drawn from the same geometry (viewBox 32, rx 10, ring r 8.5,
    stroke 3.6, five dashes of 8.2 with gaps of 2.48 starting at -76 degrees, four solid and one at 42 percent)."""
    s = 8
    n = px * s
    u = n / 32
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, n - 1, n - 1], radius=10 * u, fill=(0x2F, 0x5B, 0xEA, 255))
    r_out, r_in = (8.5 + 1.8) * u, (8.5 - 1.8) * u
    circumference = 2 * 3.141592653589793 * 8.5
    dash, period = 8.2 / circumference * 360, (8.2 + 2.48) / circumference * 360
    faint = tuple(round(c + (255 - c) * 0.42) for c in (0x2F, 0x5B, 0xEA)) + (255,)
    box = [16 * u - r_out, 16 * u - r_out, 16 * u + r_out, 16 * u + r_out]
    for k in range(5):
        start = -76 + k * period
        d.arc(box, start, start + dash, fill=(255, 255, 255, 255) if k < 4 else faint, width=round(r_out - r_in))
    out = io.BytesIO()
    im.resize((px, px), Image.LANCZOS).save(out, format="PNG")
    out.seek(0)
    return out


class Deck:
    def __init__(self, facts: Facts, shots: Path, font: str, metrics: Metrics):
        self.f, self.shots, self.font, self.m = facts, shots, font, metrics
        self.prs = Presentation()
        self.prs.slide_width, self.prs.slide_height = Inches(SW), Inches(SH)
        self.blank = self.prs.slide_layouts[6]
        self.recs: list[SlideRec] = []
        self.problems: list[str] = []
        self.slide = None
        self.rec: SlideRec | None = None
        self._mark = mark_png().getvalue()

    # -- plumbing -------------------------------------------------------------------------------------
    def theme_fonts(self) -> None:
        """So that text the lead adds by hand in PowerPoint, and the notes pages, start in the same face."""
        for part in self.prs.part.package.iter_parts():
            if str(part.partname).startswith("/ppt/theme/"):
                xml = part.blob.decode("utf-8")
                xml = re.sub(r'(<a:(?:major|minor)Font>\s*<a:latin typeface=")[^"]*(")', rf"\g<1>{self.font}\g<2>", xml)
                part._blob = xml.encode("utf-8")

    def new_slide(self, spec: dict) -> None:
        self.slide = self.prs.slides.add_slide(self.blank)
        bg = self.slide.background.fill
        bg.solid()
        bg.fore_color.rgb = rgb(PAPER)
        self.rec = SlideRec(n=spec["n"], step=spec["step"])
        self.rec.used.update(spec.get("number_words", {}).values())
        self.recs.append(self.rec)

    def _box(self, name: str, x: float, y: float, w: float, h: float) -> None:
        self.rec.boxes.append((name, x, y, w, h))

    @staticmethod
    def _shadow(shape, blur_pt: float = 18, dist_pt: float = 5, alpha_pct: int = 13) -> None:
        sp_pr = shape._element.spPr
        for old in sp_pr.findall(qn("a:effectLst")):
            sp_pr.remove(old)
        eff = sp_pr.makeelement(qn("a:effectLst"), {})
        sh = eff.makeelement(qn("a:outerShdw"), {"blurRad": str(int(blur_pt * 12700)), "dist": str(int(dist_pt * 12700)),
                                                 "dir": "5400000", "algn": "t", "rotWithShape": "0"})
        clr = sh.makeelement(qn("a:srgbClr"), {"val": INK})
        clr.append(clr.makeelement(qn("a:alpha"), {"val": str(alpha_pct * 1000)}))
        sh.append(clr)
        eff.append(sh)
        sp_pr.append(eff)

    @staticmethod
    def _round(shape, radius_in: float, w: float, h: float) -> None:
        geom = shape._element.spPr.find(qn("a:prstGeom"))
        av = geom.find(qn("a:avLst"))
        if av is None:
            av = geom.makeelement(qn("a:avLst"), {})
            geom.append(av)
        for gd in list(av):
            av.remove(gd)
        adj = min(50000, int(radius_in / min(w, h) * 100000))
        av.append(av.makeelement(qn("a:gd"), {"name": "adj", "fmla": f"val {adj}"}))

    def rect(self, name: str, x: float, y: float, w: float, h: float, fill: str | None = CARD, line: str | None = LINE,
             radius: float | None = RADIUS_CARD_IN, shadow: bool = False, dashed: bool = False, line_pt: float = 0.75,
             link: str | None = None, oval: bool = False):
        kind = MSO_SHAPE.OVAL if oval else (MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE)
        sh = self.slide.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
        sh.name = name
        if fill is None:
            sh.fill.background()
        else:
            sh.fill.solid()
            sh.fill.fore_color.rgb = rgb(fill)
        if line is None:
            sh.line.fill.background()
        else:
            sh.line.color.rgb = rgb(line)
            sh.line.width = Pt(line_pt)
            if dashed:
                sh.line.dash_style = MSO_LINE.DASH
        if radius and not oval:
            self._round(sh, radius, w, h)
        sh.shadow.inherit = False
        if shadow:
            self._shadow(sh)
        if link:
            sh.click_action.hyperlink.address = link
        self._box(name, x, y, w, h)
        return sh

    def text(self, role: str, x: float, y: float, w: float, h: float, lines: list[str] | str, pt: float, bold: bool = False,
             color: str = INK, align: str = "l", anchor: str = "t", link: str | None = None, count: bool = True):
        lines = [lines] if isinstance(lines, str) else lines
        tb = self.slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
        tb.name = role
        tf = tb.text_frame
        tf.word_wrap = False
        tf.auto_size = MSO_AUTO_SIZE.NONE
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        tf.vertical_anchor = {"t": MSO_ANCHOR.TOP, "m": MSO_ANCHOR.MIDDLE, "b": MSO_ANCHOR.BOTTOM}[anchor]
        for i, line in enumerate(lines):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            p.alignment = {"l": PP_ALIGN.LEFT, "c": PP_ALIGN.CENTER, "r": PP_ALIGN.RIGHT}[align]
            p.line_spacing = Pt(pt * LINE_PITCH)
            p.space_before = p.space_after = Pt(0)
            r = p.add_run()
            r.text = line
            r.font.name = self.font
            r.font.size = Pt(pt)
            r.font.bold = bold
            r.font.color.rgb = rgb(color)
            # Arial's PANOSE, so a machine without the face substitutes a plain sans and not a serif.
            latin = r.font._element.find(qn("a:latin"))
            if latin is not None:
                latin.set("panose", "020B0604020202020204")
                latin.set("pitchFamily", "34")
                latin.set("charset", "0")
        if link:
            tb.click_action.hyperlink.address = link
        self._box(role, x, y, w, h)
        if count:
            self.rec.texts.append(TextRec(role, lines, pt, bold, x, y, w, h))
        return tb

    def picture(self, name: str, shot: str, x: float, y: float, w: float, h: float, radius: float | None = RADIUS_CARD_IN,
                focus: tuple[float, float] = (0.5, 0.5), border: bool = True, shadow: bool = True, link: str | None = None,
                count_area: bool = True):
        path = self.shots / shot
        if not path.exists():
            raise BuildError(f"missing picture: {path}")
        with Image.open(path) as im:
            iw, ih = im.size
        pic = self.slide.shapes.add_picture(str(path), Inches(x), Inches(y), Inches(w), Inches(h))
        pic.name = name
        slot, img = w / h, iw / ih
        if abs(slot - img) / slot > 0.002:  # cover the slot, cropping the picture around its focus point
            if img > slot:
                cut = 1 - slot / img
                pic.crop_left, pic.crop_right = cut * focus[0], cut * (1 - focus[0])
            else:
                cut = 1 - img / slot
                pic.crop_top, pic.crop_bottom = cut * focus[1], cut * (1 - focus[1])
            if abs(slot - img) / slot > 0.03:
                self.problems.append(f"slide {self.rec.n}: {shot} is {iw}x{ih} (aspect {img:.3f}), slot wants {slot:.3f}; it was cropped to fit, check the render")
        if radius:
            pic.auto_shape_type = MSO_SHAPE.ROUNDED_RECTANGLE
            self._round(pic, radius, w, h)
        if border:
            pic.line.color.rgb = rgb(LINE)
            pic.line.width = Pt(0.75)
        if shadow:
            self._shadow(pic)
        if link:
            pic.click_action.hyperlink.address = link
        self._box(name, x, y, w, h)
        if count_area:
            self.rec.picture_area += w * h
            self.rec.pictures.append(shot)
        return pic

    # -- components -----------------------------------------------------------------------------------
    def brand(self, x: float, y: float, mark: float, pt: float) -> float:
        self.slide.shapes.add_picture(io.BytesIO(self._mark), Inches(x), Inches(y), Inches(mark), Inches(mark)).name = "mark"
        self._box("mark", x, y, mark, mark)
        word_w = self.m.width("OmniFlow", pt, True) * FIT_SLACK
        word_h = max(mark, pt * LINE_PITCH / 72)
        self.text("brand", x + mark + mark * 0.32, y - (word_h - mark) / 2, word_w, word_h, "OmniFlow", pt, bold=True, anchor="m")
        return x + mark + mark * 0.32 + word_w

    def pill(self, kind: str, x_right: float, y_mid: float) -> None:
        """The provenance pill of the pages: dashed ring and soft ink for Simulation, solid ink for Measured."""
        word = {"sim": "Simulation", "measured": "Measured"}[kind]
        pt, h, pad, dot = 10.5, 0.30, 0.13, 0.115
        tw = self.m.width(word, pt, True) * FIT_SLACK
        w = pad + dot + 0.07 + tw + pad
        x, y = x_right - w, y_mid - h / 2
        if kind == "sim":
            self.rect("pill-sim", x, y, w, h, fill=CARD, line=INK_FAINT, radius=h / 2, dashed=True, line_pt=1)
            self.rect("pill-sim-mark", x + pad, y_mid - dot / 2, dot, dot, fill=None, line=INK_SOFT, dashed=True, line_pt=1, oval=True)
            self.text("pill", x + pad + dot + 0.07, y, tw, h, word, pt, bold=True, color=INK_SOFT, anchor="m")
        else:
            self.rect("pill-measured", x, y, w, h, fill=INK, line=None, radius=h / 2)
            self.rect("pill-measured-mark", x + pad, y_mid - dot / 2, dot, dot, fill=CARD, line=None, oval=True)
            self.text("pill", x + pad + dot + 0.07, y, tw, h, word, pt, bold=True, color=CARD, anchor="m")

    def chrome(self, spec: dict, headline_pt: float) -> None:
        self.brand(M, 0.27, 0.28, 13)
        headline = self.f.render(spec["headline"], self.rec.used)
        self.rec.headline = headline
        self.text("headline", M, 0.63, HEAD_MAX_W, headline_pt * LINE_PITCH / 72 + 0.02, headline, headline_pt, bold=True)
        self.text("footer", M, FOOT_Y, 4.0, 0.24, self.f.render("{event}", self.rec.used), 9, color=INK_SOFT, anchor="m")
        self.text("page", SW - M - 0.6, FOOT_Y, 0.6, 0.24, str(spec["n"]), 9, color=INK_SOFT, align="r", anchor="m")

    def rail_labels(self, labels: list[str], pt: float) -> None:
        pad, tick_w, tick_h, gap = LABEL_PAD, 0.26, 0.055, 0.14
        tx, tw = RAIL_X + pad, RAIL_W - 2 * pad
        pitch = pt * LINE_PITCH / 72
        y = PIC_Y
        for i, label in enumerate(labels):
            lines = self.m.wrap(label, tw, pt, True)
            h = pad + tick_h + 0.11 + pitch * len(lines) + pad - 0.03
            self.rect(f"label-card-{i + 1}", RAIL_X, y, RAIL_W, h, shadow=True)
            self.rect(f"label-tick-{i + 1}", tx, y + pad, tick_w, tick_h, fill=SYSTEM, line=None, radius=tick_h / 2)
            self.text(f"label-{i + 1}", tx, y + pad + tick_h + 0.11, tw, pitch * len(lines), lines, pt, bold=True)
            self.rec.labels += 1
            y += h + gap

    def rail_number(self, number: str, caption: list[str], soft: list[str], predicted: bool) -> None:
        pad = 0.19
        inner = RAIL_W - 2 * pad
        num_pt = next((p for p in (48, 46, 44, 42, 40, 38, 36, 34) if self.m.width(number, p, True) * FIT_SLACK <= inner), 32)
        cap_pt, soft_pt = 13, 11.5
        cap_lines = [ln for c in caption for ln in (self.m.wrap(c, inner, cap_pt, True) if c else [""])]
        soft_lines = [ln for s in soft for ln in self.m.wrap(s, inner, soft_pt, False)]
        num_h = num_pt * LINE_PITCH / 72
        cap_pitch, soft_pitch = cap_pt * LINE_PITCH / 72, soft_pt * LINE_PITCH / 72
        cap_h = sum(cap_pitch if ln else cap_pitch * 0.45 for ln in cap_lines)
        h = pad + num_h + 0.14 + cap_h + (0.12 + soft_pitch * len(soft_lines) if soft_lines else 0) + pad
        y = PIC_Y
        self.rect("number-card", RAIL_X, y, RAIL_W, h, shadow=True)
        self.text("number", RAIL_X + pad, y + pad, inner, num_h, number, num_pt, bold=True)
        self.rec.big_numbers += 1
        cy = y + pad + num_h
        if predicted:  # the product underlines a forecast with a dashed line
            ln = self.slide.shapes.add_connector(1, Inches(RAIL_X + pad), Inches(cy + 0.03), Inches(RAIL_X + pad + self.m.width(number, num_pt, True)), Inches(cy + 0.03))
            ln.name = "number-dash"
            ln.line.color.rgb = rgb(SYSTEM)
            ln.line.width = Pt(1.75)
            ln.line.dash_style = MSO_LINE.DASH
        cy += 0.14
        for ln_text in cap_lines:
            if ln_text:
                self.text("caption", RAIL_X + pad, cy, inner, cap_pitch, ln_text, cap_pt, bold=True)
                cy += cap_pitch
            else:
                cy += cap_pitch * 0.45
        if soft_lines:
            cy += 0.12
            self.text("caption-soft", RAIL_X + pad, cy, inner, soft_pitch * len(soft_lines), soft_lines, soft_pt, color=INK_SOFT)

    # -- slides ---------------------------------------------------------------------------------------
    def title(self, spec: dict) -> None:
        self.picture("picture", spec["shot"], 0, 0, SW, SH, radius=None, border=False, shadow=False)
        x, y, w, h = 0.30, 5.06, 4.70, 1.54
        self.rect("title-card", x, y, w, h, shadow=True)
        self.brand(x + 0.26, y + 0.22, 0.46, 30)
        self.pill("sim", x + w - 0.24, y + 0.22 + 0.23)
        headline = self.f.render(spec["headline"], self.rec.used)
        self.rec.headline = headline
        inner = w - 0.52
        pt = next((p for p in (19, 18, 17, 16, 15) if self.m.width(headline, p, True) * FIT_SLACK <= inner), 14)
        self.text("headline", x + 0.26, y + 0.80, inner, pt * LINE_PITCH / 72 + 0.02, headline, pt, bold=True)
        self.text("footer", x + 0.26, y + 1.19, inner, 0.22, self.f.render("{event}", self.rec.used), 11, color=INK_SOFT, anchor="m")

    def standard(self, spec: dict, headline_pt: float, label_pt: float) -> None:
        self.chrome(spec, headline_pt)
        self.picture("picture", spec["shot"], PIC_X, PIC_Y, PIC_W, PIC_H)
        if spec.get("pill"):
            self.pill(spec["pill"], PIC_X + PIC_W - 0.22, PIC_Y - 0.07)
        if spec["kind"] == "labels":
            self.rail_labels([self.f.render(t, self.rec.used) for t in spec["labels"]], label_pt)
        else:
            self.rail_number(self.f.render(spec["number"], self.rec.used),
                             [self.f.render(t, self.rec.used) for t in spec["caption"]],
                             [self.f.render(t, self.rec.used) for t in spec.get("soft", [])], spec.get("predicted", False))

    def evidence(self, spec: dict, headline_pt: float) -> None:
        self.chrome(spec, headline_pt)
        gap = 0.10
        w = (PIC_W - gap) / 2
        for i, shot in enumerate(spec["shots"]):
            self.picture(f"evidence-{i + 1}", shot, PIC_X + i * (w + gap), PIC_Y, w, PIC_H, radius=RADIUS_CARD_IN * 0.75)
        # Six tiles, each a clickable shape that opens a live page.
        card_h, card_gap, thumb_w = 0.60, 0.07, 0.736
        thumb_h = thumb_w / 1.6
        y = PIC_Y
        label_pt = 11.5
        for fid in spec["links"]:
            fact = self.f.facts[fid]
            url, label = fact["value"], fact["label"]
            self.rec.used.add(fid)
            self.rec.links.append((label, url))
            self.rect(f"link-{fid}", RAIL_X, y, RAIL_W, card_h, shadow=True, link=url)
            self.picture(f"link-thumb-{fid}", spec["thumbs"][fid], RAIL_X + 0.07, y + (card_h - thumb_h) / 2, thumb_w, thumb_h,
                         radius=0.05, shadow=False, link=url, count_area=False)
            tx = RAIL_X + 0.07 + thumb_w + 0.12
            tw = RAIL_X + RAIL_W - 0.08 - tx
            lines = self.m.wrap(label, tw, label_pt, True)
            self.text(f"link-label-{fid}", tx, y, tw, card_h, lines, label_pt, bold=True, color=SYSTEM, anchor="m", link=url)
            y += card_h + card_gap
        # The one number on this slide that came from a real network run.
        pad = 0.17
        inner = RAIL_W - 2 * pad
        text = self.f.render(spec["measured"], self.rec.used)
        pt = 12.5
        lines = self.m.wrap(text, inner, pt, True)
        pitch = pt * LINE_PITCH / 72
        y += 0.07
        h = pad + 0.30 + 0.12 + pitch * len(lines) + pad
        self.rect("measured-card", RAIL_X, y, RAIL_W, h, shadow=True)
        pill_w = 0.13 * 2 + 0.115 + 0.07 + self.m.width("Measured", 10.5, True) * FIT_SLACK
        self.pill("measured", RAIL_X + pad + pill_w, y + pad + 0.15)
        self.text("label-1", RAIL_X + pad, y + pad + 0.30 + 0.12, inner, pitch * len(lines), lines, pt, bold=True)
        self.rec.labels += 1

    # -- notes ----------------------------------------------------------------------------------------
    def notes(self, spec: dict) -> None:
        n = str(spec["n"])
        used = set(self.rec.used)
        carried = self.f.data["carried"][n]
        out: list[str] = [f"Slide {n}. {spec['step']}", "", "Say"]
        out += [self.f.render(s, used) for s in spec["say"]]
        out += ["", "On the picture"]
        out += [self.f.render(s, used) for s in spec["picture"]]
        out += ["", "Carried from the previous deck, word for word (em dashes written as commas)"]
        out += ["Its speaker notes: " + self.f.render(t, used) for t in carried["notes"]]
        out += ["Its slide text: " + self.f.render(t, used) for t in carried["slide_text"]]
        extra = self.f.data.get("original_pitch_notes", {}).get(n)
        if extra:
            out.append("Original pitch notes: " + extra)
        on_slide = sorted(self.rec.used)
        out += ["", "Where the numbers and claims on this slide come from"]
        for fid in on_slide:
            fct = self.f.facts[fid]
            out.append(f"{fid} = {fmt_value(fct['value'])} ({fct['status']}). {fct['source']}")
        text = "\n".join(out)
        self.slide.notes_slide.notes_text_frame.text = text
        self.rec.notes = text
        self.rec.used = set(on_slide)

    # -- checks ---------------------------------------------------------------------------------------
    def check(self, spec: dict) -> None:
        rec, n = self.rec, self.rec.n
        add = self.problems.append
        limit = LIMIT_WORDS_TITLE if spec["kind"] == "title" else LIMIT_WORDS
        if rec.words > limit:
            add(f"slide {n}: {rec.words} words, limit {limit}")
        if len(rec.headline.split()) > LIMIT_HEADLINE:
            add(f"slide {n}: headline has {len(rec.headline.split())} words, limit {LIMIT_HEADLINE}")
        if rec.labels > LIMIT_LABELS:
            add(f"slide {n}: {rec.labels} labels, limit {LIMIT_LABELS}")
        if rec.big_numbers > 1 or (rec.big_numbers and rec.labels):
            add(f"slide {n}: a slide carries three labels or one big number, not both")
        share = rec.picture_area / (SW * SH)
        if share < MIN_PICTURE_SHARE:
            add(f"slide {n}: pictures cover {share:.1%} of the slide, minimum {MIN_PICTURE_SHARE:.0%}")
        # Numbers typed into the spec instead of coming from facts.json.
        words = spec.get("number_words", {})
        for key in ("headline", "number", "measured"):
            if key in spec:
                for bad in self.f.literal_numbers(spec[key], words):
                    add(f"slide {n}: '{bad}' in the {key} is not from facts.json")
        for key in ("labels", "caption", "soft"):
            for t in spec.get(key, []):
                for bad in self.f.literal_numbers(t, words):
                    add(f"slide {n}: '{bad}' in {key} is not from facts.json")
        for name, x, y, w, h in rec.boxes:
            if x < -0.001 or y < -0.001 or x + w > SW + 0.001 or y + h > SH + 0.001:
                add(f"slide {n}: {name} leaves the slide ({x:.2f},{y:.2f} {w:.2f}x{h:.2f})")
        for t in rec.texts:
            for line in t.lines:
                need = self.m.width(line, t.pt, t.bold) * FIT_SLACK
                if need > t.w + 0.001:
                    add(f"slide {n}: {t.role} '{line}' needs {need:.2f} in at {t.pt} pt, box is {t.w:.2f} in")
                if "\u2014" in line or "\u2013" in line:
                    add(f"slide {n}: {t.role} has a dash character")
                letters = [c for c in line if c.isalpha()]
                if len(letters) > 6 and all(c.isupper() for c in letters):
                    add(f"slide {n}: {t.role} '{line}' is all capitals")
            if len(t.lines) * t.pt * LINE_PITCH / 72 > t.h + 0.02:
                add(f"slide {n}: {t.role} has {len(t.lines)} lines at {t.pt} pt, box is {t.h:.2f} in tall")
        if not rec.notes.strip():
            add(f"slide {n}: no speaker notes")
        if "\u2014" in rec.notes:
            add(f"slide {n}: em dash in the notes")
        carried = self.f.data["carried"][str(n)]
        for t in carried["notes"] + carried["slide_text"]:
            if self.f.render(t) not in rec.notes:
                add(f"slide {n}: carried text missing from the notes: {t[:60]}")


# ---------------------------------------------------------------------------------------------------------
# Shots: placeholders and facts read off pictures
# ---------------------------------------------------------------------------------------------------------
def sha16(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:16]


def shot_status(shots: Path) -> dict[str, str]:
    manifest = shots / "manifest.json"
    known = json.loads(manifest.read_text(encoding="utf-8"))["shots"] if manifest.exists() else {}
    out = {}
    for p in sorted(shots.glob("*.png")):
        ph = known.get(p.name, {}).get("placeholder_sha256")
        out[p.name] = "placeholder" if ph and hashlib.sha256(p.read_bytes()).hexdigest() == ph else "final"
    return out


def stale_shot_facts(facts: Facts, shots: Path) -> list[str]:
    out = []
    for fid, f in facts.facts.items():
        if "shot" in f:
            p = shots / f["shot"]
            if not p.exists():
                out.append(f"fact {fid}: its picture {f['shot']} is missing")
            elif sha16(p) != f.get("shot_sha256"):
                out.append(f"fact {fid} = {fmt_value(f['value'])} was read off {f['shot']}, which has changed. Re-read the value, then run --stamp-shots")
    return out


def stamp_shots(facts_path: Path, shots: Path) -> int:
    """Rewrites only the shot_sha256 lines of facts.json, leaving its layout alone."""
    data = json.loads(facts_path.read_text(encoding="utf-8"))["facts"]
    lines = facts_path.read_text(encoding="utf-8").split("\n")
    current, changed = None, 0
    for i, line in enumerate(lines):
        m = re.match(r'^    "([a-z0-9_]+)": \{', line)
        if m:
            current = m.group(1)
        m = re.match(r'^(\s+"shot_sha256": ")[0-9a-f]*(",?)\s*$', line)
        if m and current in data and "shot" in data[current]:
            new = f"{m.group(1)}{sha16(shots / data[current]['shot'])}{m.group(2)}"
            changed += new != line
            lines[i] = new
    facts_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"stamped {changed} facts in {facts_path}")
    return 0


# ---------------------------------------------------------------------------------------------------------
def main() -> int:
    ap = argparse.ArgumentParser(description="Build the OmniFlow submission deck from facts.json and shots/.")
    ap.add_argument("--facts", type=Path, default=HERE / "facts.json")
    ap.add_argument("--shots", type=Path, default=HERE / "shots")
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--font", default="Plus Jakarta Sans", help="typeface named in the file; boxes are sized for Arial Bold as the fallback")
    ap.add_argument("--check-only", action="store_true", help="run the checks, write nothing")
    ap.add_argument("--stamp-shots", action="store_true", help="record the current picture hashes on the facts read off them")
    ap.add_argument("--allow-stale", action="store_true", help="build even when a fact was read off a picture that has since changed")
    args = ap.parse_args()

    if args.stamp_shots:
        return stamp_shots(args.facts, args.shots)

    try:
        facts = Facts(load_facts(args.facts))
        metrics = Metrics()
        deck = Deck(facts, args.shots, args.font, metrics)
        # One headline size and one label size for the whole deck: the largest that fits every slide.
        heads = [facts.render(s["headline"]) for s in SLIDES if s["kind"] != "title"]
        headline_pt = next((p for p in (28, 27, 26, 25, 24, 23, 22) if all(metrics.width(h, p, True) * FIT_SLACK <= HEAD_MAX_W for h in heads)), 21)
        label_w = RAIL_W - 2 * LABEL_PAD
        labels = [facts.render(t) for s in SLIDES for t in s.get("labels", [])]
        # Labels: the largest size at which every label fits in three lines with no orphan (a line under
        # 45 percent of the label's widest line).
        def tidy(p: float) -> bool:
            for t in labels:
                widths = [metrics.width(ln, p, True) for ln in metrics.wrap(t, label_w, p, True)]
                if len(widths) > 3 or min(widths) < 0.45 * max(widths):
                    return False
            return True

        label_pt = next((p for p in (14, 13.5, 13, 12.5) if tidy(p)), 12.5)
        for t in labels:
            if len(metrics.wrap(t, label_w, label_pt, True)) > 3 or any(metrics.width(w, label_pt, True) * FIT_SLACK > label_w for w in t.split()):
                deck.problems.append(f"label '{t}' does not fit the rail in three lines at {label_pt} pt; shorten it in facts.json")
        for spec in SLIDES:
            deck.new_slide(spec)
            if spec["kind"] == "title":
                deck.title(spec)
            elif spec["kind"] == "evidence":
                deck.evidence(spec, headline_pt)
            else:
                deck.standard(spec, headline_pt, label_pt)
            deck.notes(spec)
            deck.check(spec)
    except BuildError as exc:
        print(f"BUILD FAILED: {exc}", file=sys.stderr)
        return 1

    problems = list(deck.problems)
    stale = stale_shot_facts(facts, args.shots)
    if not args.allow_stale:
        problems += stale
    statuses = shot_status(args.shots)
    used_shots = [s for r in deck.recs for s in r.pictures] + [t for spec in SLIDES for t in spec.get("thumbs", {}).values()]
    placeholders = sorted({s for s in used_shots if statuses.get(s) == "placeholder"})

    print(f"faces measured: {', '.join(metrics.names)}; typeface named in the file: {args.font}")
    print(f"headline {headline_pt} pt, labels {label_pt} pt, slide {SW} x {SH} in")
    print(f"{'slide':<6}{'step':<27}{'words':>6}{'headline':>9}{'labels':>7}{'number':>7}{'picture %':>10}  pictures")
    for r in deck.recs:
        print(f"{r.n:<6}{r.step:<27}{r.words:>6}{len(r.headline.split()):>9}{r.labels:>7}{r.big_numbers:>7}{r.picture_area / (SW * SH) * 100:>9.1f}%  {', '.join(r.pictures)}")
    on_slides = sorted({fid for r in deck.recs for fid in r.used})
    by_status: dict[str, list[str]] = {}
    for fid in on_slides:
        by_status.setdefault(facts.facts[fid]["status"], []).append(fid)
    print(f"facts on slides: {len(on_slides)} (" + "; ".join(f"{k}: {len(v)}" for k, v in sorted(by_status.items())) + ")")
    for status in ("carried", "carried, lead re-measures"):
        for fid in by_status.get(status, []):
            print(f"  {status}: {fid} = {fmt_value(facts.facts[fid]['value'])}")
    print(f"placeholder pictures still in use: {len(placeholders)} of {len(set(used_shots))}")
    for s in stale if args.allow_stale else []:
        print(f"  STALE (allowed): {s}")

    if problems:
        print(f"\n{len(problems)} PROBLEM(S), deck not written:", file=sys.stderr)
        for p in problems:
            print(f"  - {p}", file=sys.stderr)
        return 1
    if args.check_only:
        print("checks passed (check only, nothing written)")
        return 0

    deck.theme_fonts()
    core = deck.prs.core_properties
    core.title, core.author, core.last_modified_by = "OmniFlow, festive retail submission", "OmniFlow", "OmniFlow"
    core.subject, core.keywords, core.comments = "AI NXT 2026, Challenge 01", "", ""
    args.out.parent.mkdir(parents=True, exist_ok=True)
    deck.prs.save(str(args.out))
    report = {
        "deck": args.out.as_posix(), "deck_sha256": hashlib.sha256(args.out.read_bytes()).hexdigest(),
        "deck_bytes": args.out.stat().st_size, "typeface": args.font, "faces_measured": metrics.names,
        "headline_pt": headline_pt, "label_pt": label_pt,
        "slides": [{"n": r.n, "step": r.step, "headline": r.headline, "words": r.words, "labels": r.labels, "big_numbers": r.big_numbers,
                    "picture_share": round(r.picture_area / (SW * SH), 4), "pictures": r.pictures, "facts": sorted(r.used),
                    "links": r.links, "text": [" / ".join(t.lines) for t in r.texts]} for r in deck.recs],
        "placeholder_pictures": placeholders, "stale_shot_facts": stale,
    }
    report_path = args.out.with_name("build-report.json")
    report_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"checks passed\nwrote {args.out} ({args.out.stat().st_size / 1e6:.1f} MB)\nwrote {report_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
