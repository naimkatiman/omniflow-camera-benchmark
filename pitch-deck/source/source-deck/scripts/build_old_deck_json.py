"""Build research/old-deck.json from the raw inventory, the hand-written annotations, facts.json and the link check.

Usage: python -I build_old_deck_json.py <inventory-raw.json> <annotations.json> <facts.json> <links-checked.json>
                                        <parity.json> <out old-deck.json>

Refuses to build when an annotated string is not on the slide, or a text box is left unaccounted for.
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

FOOTER = "AI NXT 2026 / CHALLENGE 01 / OMNIFLOW AI"


def collapse(text):
    return " ".join(text.split())


def words(text):
    return [t for t in text.split() if re.search(r"[A-Za-z0-9]", t)]


def main():
    inv = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    ann = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))["slides"]
    facts = json.loads(Path(sys.argv[3]).read_text(encoding="utf-8"))
    links = json.loads(Path(sys.argv[4]).read_text(encoding="utf-8"))
    parity = json.loads(Path(sys.argv[5]).read_text(encoding="utf-8"))
    out_path = Path(sys.argv[6])
    status_by_url = {r["url"]: r for r in links["results"]}
    problems = []

    # theme
    palette = {
        "#122232": "navy: title-slide background, dark cards, headline text",
        "#203548": "slate navy: zone-map panel on a dark ground",
        "#F7F6F2": "warm off-white: background of slides 2 to 10",
        "#FFFFFF": "cards; text on dark",
        "#DCE5E5": "card borders and footer rule",
        "#E8F2EF": "mint: the Respond card and the Detect + decide card",
        "#087D75": "teal: kickers, labels, takeaway lines, bullets, demand-based blocks",
        "#86D6C7": "light teal: kicker on the dark title slide",
        "#B4D8D3": "pale teal: secondary text on dark",
        "#A5C8C6": "grey teal: small labels on dark cards",
        "#A7E8CA": "mint text on the digital sign",
        "#526474": "grey: body text, sub lines, footer",
        "#C44343": "red: zone over its limit (count and dots)",
        "#FBE5E0": "red tint: card of a zone over its limit",
        "#18845D": "green: zone under its limit (count and dots)",
        "#E1F3E9": "green tint: card of a zone under its limit",
        "#D87337": "orange: slide 8 zone counts and dots; fixed-schedule blocks on slide 9",
        "#FFF0DA": "orange tint: slide 8 zone cards",
    }
    theme = {
        "fontUsed": "Aptos (set on every paragraph through a:pPr/a:defRPr; 1142 words, no other face)",
        "fontsNamedInFile": "Aptos, Calibri (PowerPoint's own list)",
        "themeFonts": {"major": inv["themes"][0]["majorFont"], "minor": inv["themes"][0]["minorFont"],
                       "note": "The Office theme's Calibri is never used by visible text."},
        "embeddedFonts": inv["embeddedFonts"],
        "officeThemeColours": inv["themes"][0]["colours"],
        "officeThemeNote": "Default python-pptx template theme ('Office Theme'). The deck's look comes from literal sRGB values on shapes, not from this theme. The one visible leak is hlink #0000FF: the two links on slide 10 render blue.",
        "palette": palette,
        "typeScalePt": {
            "52": "product name, slide 1", "35": "RM96 / day", "32": "tagline, slide 1", "31": "slide headline",
            "29": "digital sign capitals", "25": "stage names (slide 2), big figure on dark cards",
            "23": "card heads; promise line on slide 1", "21": "closing line, slide 2", "20": "RM1,152 line",
            "19": "stage numbers, slide 2", "18": "sign sub lines; formula line", "17": "card body; takeaway line",
            "16": "sub line under the headline; slide 10 bullets; block digits", "15": "zone counts; dark-card detail; slide 8 rows; caveat line on slide 9",
            "14": "context line slide 1; totals 48 and 40", "13": "slide 8 row labels; slide 10 card labels",
            "12": "kicker slide 1; 'Illustrative zone map'; slide 9 legend and card label", "11": "kickers; card labels; caveat labels on dark cards; slide 1 caption",
            "10": "page number", "9": "zone names; walkway strip; footer"},
        "pxPerPtAt1920": 2.0,
        "wordsBySizePt": inv["sizesUsed_words"],
        "cardCornerRadius": "roundRect adj 12000 on every card",
        "shadows": "No explicit effect on any shape. Every autoshape references the theme's effect style 2 (p:style effectRef idx=2), which PowerPoint draws as the soft drop shadow seen in the renders.",
        "transitions": "none", "animations": "none",
    }

    slides_out, total_words = [], 0
    for s in inv["slides"]:
        n = s["n"]
        a = ann[str(n)]
        boxes = [sh for sh in s["shapes"] if (sh.get("text") or "").strip()]
        exact = {}
        for sh in boxes:
            exact.setdefault(collapse(sh["text"]), []).append(sh)
        have = Counter(collapse(sh["text"]) for sh in boxes)
        page = "%02d / 10" % n
        expected = [a["kicker"], a["headline"], a["sub"]] + a["labels"]
        if n > 1:
            expected += [FOOTER, page]
        want = Counter(collapse(t) for t in expected)
        if have != want:
            problems.append("slide %d: on slide but not annotated: %s; annotated but not on slide: %s" % (
                n, dict(have - want), dict(want - have)))

        def as_printed(text):
            hits = exact.get(collapse(text))
            return hits[0]["text"] if hits else text

        all_text = collapse(" ".join(expected))
        for num in a["numbers"]:
            if collapse(num) not in all_text:
                problems.append("slide %d: number %r not found in slide text" % (n, num))
        for num in a["numberMeaning"]:
            if num not in a["numbers"]:
                problems.append("slide %d: numberMeaning key %r is not in numbers" % (n, num))

        # notes: verbatim from the pptx, and compared with the copy carried in facts.json
        notes = s["notes"] or ""
        carried = " ".join(facts["carried"][str(n)]["notes"])

        def fill(match):
            key = match.group(1).split("|")[0]
            return str(facts["facts"][key]["value"])
        carried_filled = re.sub(r"\{([^}]+)\}", fill, carried)
        notes_as_carried = notes.replace(" \u2014 ", ", ").replace("\u2014", ", ")
        notes_match = collapse(carried_filled) == collapse(notes_as_carried)

        by_size = Counter()
        smallest = 999
        for sh in boxes:
            for para in sh["text_detail"]["paragraphs"]:
                size = (para.get("style") or {}).get("size_pt")
                count = len(words(para["text"]))
                if size and count:
                    by_size[size] += count
                    smallest = min(smallest, size)
        wc = sum(len(words(sh["text"])) for sh in boxes)
        chrome = len(words(a["kicker"])) + (len(words(FOOTER)) + len(words(page)) if n > 1 else 0)
        total_words += wc
        slide_links = [{"text": l["text"], "url": l["url"], "shape": l["shape"],
                        "status": status_by_url.get(l["url"], {}).get("get")} for l in s["links"]]
        slides_out.append({
            "n": n,
            "message": a["message"],
            "kicker": as_printed(a["kicker"]),
            "headline": as_printed(a["headline"]),
            "sub": as_printed(a["sub"]),
            "labels": [as_printed(t) for t in a["labels"]],
            "footer": None if n == 1 else as_printed(FOOTER),
            "pageNumber": None if n == 1 else page,
            "numbers": a["numbers"],
            "numberMeaning": a["numberMeaning"],
            "visual": a["visual"],
            "background": s["background"],
            "shapeCount": s["shape_count"],
            "pictures": [{"image": sh["image"], "alt": sh.get("alt"), "crop_thousandths_of_percent": sh.get("crop"),
                          "box_px_at_1920": sh["geometry"]} for sh in s["shapes"] if sh["kind"] == "pic"],
            "links": slide_links,
            "notes": notes,
            "notesWordCount": len(words(notes)),
            "notesMatchFactsCarriedCopy": notes_match,
            "caveats": a["caveats"],
            "wordCount": wc,
            "wordCountWithoutKickerFooterPage": wc - chrome,
            "wordsBySizePt": {str(k): v for k, v in sorted(by_size.items(), reverse=True)},
            "wordsBelow18pt": sum(v for k, v in by_size.items() if k < 18),
            "wordsBelow12pt": sum(v for k, v in by_size.items() if k < 12),
            "smallestTextPt": smallest,
            "factDiffs": a["factDiffs"],
            "factAgreements": a["factAgreements"],
            "factsNotPrinted": a["factsNotPrinted"],
            "render": "E:/Ai/ainxt-research/omniflow-deck/source-deck/render/Slide%d.PNG" % n,
        })

    if problems:
        print("NOT BUILT")
        for p in problems:
            print(" -", p)
        sys.exit(1)

    deck_links = []
    for s in slides_out:
        for l in s["links"]:
            r = status_by_url[l["url"]]
            deck_links.append({"slide": s["n"], "text": l["text"], "url": l["url"], "status": r["get"],
                               "headStatus": r["head"], "title": r["title"], "what": r["what"]})
    fact_urls = [{"factId": r["factId"], "label": r["factLabel"], "url": r["url"], "status": r["get"],
                  "headStatus": r["head"], "title": r["title"], "description": r["description"],
                  "what": r["what"], "inOldDeck": r["inDeck"],
                  "factStatus": facts["facts"][r["factId"]]["status"],
                  "factSource": facts["facts"][r["factId"]]["source"]} for r in links["results"]]

    out = {
        "source": {
            "original": "C:/Users/thinkpad/Desktop/OmniFlow Hackathon Proof 2026-12-08/OmniFlow_Festive_Retail_Submission.pptx",
            "workingCopy": "E:/Ai/ainxt-research/omniflow-deck/source-deck/deck.pptx",
            "sha256": inv["sha256"], "bytes": inv["bytes"], "slides": len(slides_out),
            "generator": inv["properties"].get("description"),
            "metadataNote": "Core properties are the untouched python-pptx template defaults (lastModifiedBy 'Steve Canny', created 2013-01-27, title empty, app label 'On-screen Show (4:3)'). They say nothing true about this deck.",
            "factsFile": "E:/Ai/ainxt-research/omniflow/scripts/deck/facts.json (read only; its meta.previous_deck sha256 prefix 2df2de3c147f8280 matches this file)",
        },
        "slideSize": {
            "emu": inv["slideSize"]["emu"], "inches": inv["slideSize"]["inches"], "points": [960, 540],
            "aspect": "16:9", "renderPx": [1920, 1080],
            "note": "cx is 12191695 EMU, 305 EMU short of 13.333 in; sldSz still carries the stale attribute type='screen4x3'.",
        },
        "theme": theme,
        "links": deck_links,
        "linksChecked": {"utc": links["checked_utc"], "method": links["method"]},
        "factsUrls": fact_urls,
        "media": [{"part": m["part"], "saved": m["saved"].replace("\\", "/"), "bytes": m["bytes"], "sha256": m["sha256"]}
                  for m in inv["media"]],
        "mediaNote": "image2.png is the picture on slide 10 (byte-identical to proof 04-CodeBuddy-test-fix.png, 3098 x 1850). image1.png (byte-identical to proof 01-CodeBuddy-prompt-and-review.png, 2880 x 1800) has a relationship on slide 10 but no picture shape uses it: 791 KB of unused payload.",
        "totals": {"wordsOnSlides": total_words, "notesWords": sum(s["notesWordCount"] for s in slides_out),
                   "wordsBelow18pt": sum(s["wordsBelow18pt"] for s in slides_out),
                   "wordsBelow12pt": sum(s["wordsBelow12pt"] for s in slides_out)},
        "forecastParity": {
            "file": "C:/Users/thinkpad/Desktop/OmniFlow Hackathon Proof 2026-12-08/08-forecast-parity.json",
            "checked_utc": parity["checked_utc"], "result": parity["result"], "source": parity["source"],
            "thresholdComparisons": parity["total_threshold_comparisons"],
            "snapshotComparisons": parity["total_snapshot_comparisons"],
            "layouts": parity["layouts"],
            "scenarios": [{"seed": sc["seed"], "policy": sc["policy"], "snapshots": len(sc["matched_snapshots"])}
                          for sc in parity["scenarios"]],
            "sourceSha256": parity["source_sha256"],
            "containsTheFigures53_293_299": False,
            "proves": "The rewritten src/sim/forecast.ts gives bit-identical output to the original: 528 of 528 spillLength threshold cases (line layout 19 slots, 192 cases; serpentine 37 slots, 336 cases) and 28 of 28 full-state snapshots (seeds 7 and 101, baseline and omniflow policy, every 300 simulated seconds from 0 to 1800). So the CodeBuddy rewrite of the forecast did not move any simulated number, including 53 / 293 / 299.",
            "doesNotProve": "It does not contain, derive or re-measure 53, 293 or 299. It does not replay the five-minute spill incident those figures come from. It compares against a frozen simulation with only forecast.ts swapped, so it says nothing about engine changes made after it. The forecast.ts in E:/Ai/ainxt-research/omniflow today hashes to 7c7283b57cd968d9..., which is neither the 'original' nor the 'final' hash in the file.",
        },
        "slides": slides_out,
    }
    out_path.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("built", out_path, out_path.stat().st_size, "bytes")
    print("n  words  noChrome  <18pt  <12pt  minPt  notesWords  notesMatchFacts  diffs")
    for s in slides_out:
        print("%-2d %5d  %8d  %5d  %5d  %5s  %10d  %15s  %5d" % (
            s["n"], s["wordCount"], s["wordCountWithoutKickerFooterPage"], s["wordsBelow18pt"], s["wordsBelow12pt"],
            s["smallestTextPt"], s["notesWordCount"], s["notesMatchFactsCarriedCopy"], len(s["factDiffs"])))
    print("totals", out["totals"])


if __name__ == "__main__":
    main()
