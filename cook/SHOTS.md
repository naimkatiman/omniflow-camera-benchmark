# Shots

Each shot is one screen state at 1920x1080, rendered by `npm run stills` from a fixed seed (7). Word budget counts visible interface words that contain a letter; numbers and in-world signage are not counted.

| Shot | Refs | Shows | Camera | Take from the refs | Watch for | Words |
|---|---|---|---|---|---|---|
| S01 overview | T01, R01, R05, R03 | Whole store at the peak of the surge, manager not yet acted: gauges on all four zones, journey rail, timeline | Three-quarter overview, long lens, light tilt-shift | Felt: floating legend over a full-bleed canvas. SeatGeek: values pinned on the venue. Navan: time scrubber | Far racks and fitting rooms need detail; nothing may look copy-pasted | 30 |
| S02 pay | T02, R02, R04 | Checkout line standing in the walkway, one incident card with three scored options and decision buttons | Closer on zone D and the walkway | Nextdoor: one alert card over the map. Origin: forecast with a future marker | The obstruction must be readable in 3D without the card | 60 |
| S03 browse | T03, R01, R05 | Zone A over its limit with heat, customer sign pointing to zone B, people moving to B | Over zones A and B | Felt: selected object popover | Heat must not look like a generic blob | 40 |
| S04 fit | T04, R05, R06 | Eight rooms with free, occupied and reset states, the room display, attendant on post | Low three-quarter on zone C | SeatGeek: availability at a glance. Zillow: 3D with plan | No camera in this zone; curtains carry the state | 40 |
| S05 staff | T05, R07 | Staff phone with the task and accept button, staff member walking the dispatch route to counter 3 | Mid shot following the route | Airwallex: one clear primary action | Phone must read as a device, route as a system-blue line | 50 |
| S06 compare | T06, R04, R06 | Two models side by side from the same seed, baseline and OmniFlow, with three headline numbers and the 30-seed strip | Wide on both models | Origin: scenario compare. Zillow: split view | The word Simulated on the panel; one glance tells which side is better | 50 |
| S07 link | T07, R02 | Simulated outage: zones hatched grey with a question mark, recommendation withheld, link chip open with profiles | Overview | Nextdoor: card states | Uncertain must look different from every crowd state | 45 |
| S08 enter | T08, R04, R03 | Entrance: people counter, 86 of 120 style gauge with the 5 minute forecast and band | Close on the entrance and walkway | Origin: forecast line with band | Predicted is dashed with a band, observed is solid | 40 |

References: T is an offline Cycles render of the same shot from the same camera (the 3D target), R is a shipped product screen from Mobbin (the interface target).

Rubric mapping: composition = layout and spacing; materials = typography, components and 3D surfaces; motion = interaction and transitions (judged from frame sequences); plus text economy.
