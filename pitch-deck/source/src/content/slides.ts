// The deck's words, numbers and stage cues. Owner: the lead.
//
// Source: OmniFlow_Festive_Retail_Submission.pptx (ten slides, 2026-12-08). Same story, same order,
// same caveats. Figures follow the source deck, except the walkway and wait results on slides 6, 8
// and 9, which follow the live dashboard (medians of 30 simulated runs) by the owner's decision of
// 2026-12-10. What changed otherwise: the long card text moved into the speaker notes so the
// room can read the slide, every caveat is on screen at body size, em dashes became commas, and
// all-caps labels became sentence case to match the OmniFlow identity.
//
// Builders: render this file, do not rewrite its text. Numbers on screen must come from here.

import type { SlideContent, StageCue, ZoneId, ZoneState } from '../contracts'

export const EVENT_LINE = 'AI NXT 2026 / Challenge 01'
export const BRAND = 'OmniFlow AI'
/** Team name, members and roles, required on the title slide by the organiser's submission guide. */
export const TEAM_LINE = 'Team 12: Space Canai'
export const TEAM_MEMBERS = 'Naim (builder) · Umeysh, Waiyy and Yen (learners)'

export const LINKS = {
  twin: 'https://omniflow.m-naim.workers.dev/',
  dashboard: 'https://omniflow.m-naim.workers.dev/dashboard/',
  trial: 'https://omniflow.m-naim.workers.dev/trial/',
} as const

/** The illustrative zone counts of the source deck's title and sale-floor slides. */
const ZONES_BUSY: Partial<Record<ZoneId, ZoneState>> = { A: 'blocked', B: 'clear', C: 'blocked', D: 'blocked' }

const GAUGES_BUSY = [
  { anchor: 'zoneA', label: 'A', role: 'Main sale', count: 30, capacity: 24, state: 'blocked' },
  { anchor: 'zoneB', label: 'B', role: 'Same sale stock', count: 8, capacity: 20, state: 'clear' },
  { anchor: 'zoneC', label: 'C', role: 'Fitting', count: 12, capacity: 8, state: 'blocked' },
  { anchor: 'zoneD', label: 'D', role: 'Checkout', count: 16, capacity: 12, state: 'blocked' },
] as const

const journey = (reached: number): StageCue => ({
  pose: 'journey',
  route: 'journey',
  journeyProgress: reached,
})

export const SLIDES: SlideContent[] = [
  // 1 ---------------------------------------------------------------------
  {
    n: 1,
    id: 'title',
    layout: 'title',
    headline: 'OmniFlow AI',
    sub: 'Smarter festive sale operations',
    panel: {
      promise: 'Keep the walkway clear and shorten waits with the same staff.',
      context: 'H&M-style fashion retail · CNY / Hari Raya sales',
      event: EVENT_LINE,
      team: TEAM_LINE,
      members: TEAM_MEMBERS,
      floorLabels: ['Entrance', 'Main walkway', 'Exit'],
      // Blender-rendered opening move. It ends on the stage's 'overview' pose, then the live stage takes over.
      heroVideo: { webm: 'video/title.webm', mp4: 'video/title.mp4', poster: 'video/title-poster.jpg' },
      wordmark: 'motion/m01-wordmark.json',
    },
    gauges: [...GAUGES_BUSY],
    caveats: [{ kind: 'pill', text: 'Illustrative virtual store, not an H&M deployment' }],
    steps: [{ label: 'The store on a busy festive weekend', stage: { pose: 'overview', zones: ZONES_BUSY } }],
    notes: [
      'Open with a relatable busy festive weekend. H&M is an illustrative retailer, not a partner.',
      'The four zone counts are illustrative.',
    ],
  },

  // 2 ---------------------------------------------------------------------
  {
    n: 2,
    id: 'problem',
    layout: 'journey',
    chip: 'Problem and users',
    headline: 'One shopping trip. Five operational problems.',
    sub: 'Shoppers wait, floor staff notice late and the store manager works from separate tools.',
    panel: {
      rail: 'motion/m02-journey-rail.json',
      stations: [
        { n: '01', stage: 'Enter', problem: 'Crowd builds', source: 'People counters', icon: 'icon-enter', sourceIcon: 'sensor-counter', anchor: 'stationEnter' },
        { n: '02', stage: 'Browse', problem: 'Sale racks jam', source: 'AI heatmap', icon: 'icon-browse', sourceIcon: 'sensor-heatmap', anchor: 'stationBrowse' },
        { n: '03', stage: 'Try on', problem: 'Room queues grow', source: 'Occupancy sensors', icon: 'icon-tryon', sourceIcon: 'sensor-room', anchor: 'stationTryOn' },
        { n: '04', stage: 'Pay', problem: 'Checkout backs up', source: 'Queue + POS data', icon: 'icon-pay', sourceIcon: 'sensor-pos', anchor: 'stationPay' },
        { n: '05', stage: 'Operate', problem: 'Staff in wrong zones', source: 'Demand + skills', icon: 'icon-operate', sourceIcon: 'sensor-skills', anchor: 'stationOperate' },
      ],
    },
    closing: {
      label: 'One view',
      text: 'The store manager needs one view of the entire journey, not five disconnected tools.',
    },
    caveats: [{ kind: 'pill', text: 'Data sources are simulated inputs in this prototype' }],
    steps: [
      { label: 'The shopper route through the store', stage: journey(0) },
      { label: 'Enter: crowd builds', stage: journey(1) },
      { label: 'Browse: sale racks jam', stage: journey(2) },
      { label: 'Try on: room queues grow', stage: journey(3) },
      { label: 'Pay: checkout backs up', stage: journey(4) },
      { label: 'Operate: staff in wrong zones', stage: journey(5) },
      { label: 'One view of the whole journey', stage: journey(5) },
    ],
    notes: [
      'Follow the shopper journey; each stage has a distinct problem and its own operational response.',
      'On a busy festive weekend the congestion moves with the customer, from entry to browsing, fitting and checkout. Users: shoppers feel the waits, floor staff and the supervisor act on them, the store manager decides. Today staff notice congestion only when the store already feels crowded, and each problem sits in its own tool.',
      'In the prototype the five data sources are simulated inputs, not installed sensors or a live POS feed.',
    ],
  },

  // 3 ---------------------------------------------------------------------
  {
    n: 3,
    id: 'entrance',
    layout: 'stage',
    chip: 'Stage 1 of 5: Entrance',
    headline: 'Know the crowd before it becomes a problem',
    sub: 'A people-counting sensor at the entrance supplies live arrival and departure counts.',
    beats: [
      { step: 0, role: 'Problem', head: 'Sudden rush', line: 'More shoppers enter than leave.', icon: 'icon-enter' },
      { step: 1, role: 'Detect', head: 'Count + predict', line: 'Track entries, exits and occupancy. Forecast the next five minutes.', icon: 'sensor-counter' },
      { step: 2, role: 'Respond', head: 'Prepare early', line: 'Warn the manager to prepare staff and review entry flow under approved safety procedures.', icon: 'tick' },
    ],
    panel: {
      kind: 'forecast',
      label: 'Illustrative forecast',
      count: 86,
      capacity: 120,
      projected: 121,
      horizon: '5 min',
      projectedLine: 'Projected: 121 in 5 min.',
      action: 'Prepare peak-hour operations.',
      motion: { webm: 'motion/m03-entrance-forecast.webm', poster: 'motion/m03-entrance-forecast.png' },
      fromStep: 1,
      projectedFromStep: 2,
    },
    closing: { label: 'Pilot measure', text: 'How much warning does a manager get before a surge?' },
    caveats: [{ kind: 'pill', text: 'Illustrative forecast' }],
    steps: [
      { label: 'Problem: shoppers arrive faster than they leave', stage: { pose: 'enter', choreo: { arrivals: { segment: 'arrivals', at: 'play' } } } },
      { label: 'Detect: 86 of 120 inside', stage: { pose: 'enter', choreo: { arrivals: { segment: 'arrivals', at: 'end' } } } },
      { label: 'Respond: projected 121 in five minutes, prepare early', stage: { pose: 'enter', choreo: { arrivals: { segment: 'arrivals', at: 'end' } } } },
    ],
    notes: [
      'The 86/120 example assumes 12 arrivals and 5 departures per minute. Forecast is illustrative.',
      'Problem: more shoppers enter than leave. Staff only notice when the store feels crowded.',
      'Detect: track entries, exits and occupancy. Forecast the next five minutes.',
      'Respond: warn the manager to prepare staff and review entry flow under approved safety procedures. The system warns a manager; it does not meter entry by itself.',
    ],
  },

  // 4 ---------------------------------------------------------------------
  {
    n: 4,
    id: 'sale-floor',
    layout: 'stage',
    chip: 'Stage 2 of 5: Sale floor',
    headline: 'Make crowded sale areas easier to shop',
    sub: 'A heatmap reveals where movement slows down. An inventory check makes guidance relevant.',
    beats: [
      { step: 0, role: 'Detect', head: 'Crowded sale racks', line: 'AI checks density and movement.', icon: 'sensor-heatmap' },
      { step: 1, role: 'Decide', head: 'Same sale, quieter zone', line: 'If the same promotion is available in Zone B, recommend that alternative.', icon: 'tick' },
    ],
    panel: {
      kind: 'sign',
      label: 'Customer digital sign',
      lines: ['More styles.', 'Same sale.'],
      detail: 'Additional sale stock → Zone B',
      footnote: 'Less crowded right now',
      mapCaption: 'Illustrative zone map',
      motion: { webm: 'motion/m04-sign.webm', poster: 'motion/m04-sign.png' },
      fromStep: 2,
    },
    gauges: [...GAUGES_BUSY],
    closing: { label: 'Pilot measure', text: 'Check whether shoppers follow the sign and the crowded zone clears.' },
    caveats: [
      { kind: 'pill', text: 'Illustrative zone map' },
      { kind: 'line', text: 'Guidance needs confirmed eligible stock and safe capacity. Nobody is redirected by force.' },
    ],
    steps: [
      { label: 'Detect: zone A over its limit, movement slows', stage: { pose: 'browse', zones: ZONES_BUSY, heat: 1 } },
      { label: 'Decide: the same promotion has stock and room in zone B', stage: { pose: 'browse', zones: ZONES_BUSY, heat: 1 } },
      { label: 'Sign on: a few shoppers choose zone B', stage: { pose: 'browse', zones: ZONES_BUSY, heat: 1, signOn: true, choreo: { peel: { segment: 'peel_to_b', at: 'play' } } } },
    ],
    notes: [
      'Alternative guidance requires confirmed eligible stock and safe capacity. Do not force redirection.',
      'AI checks density and movement. If the same promotion is available in Zone B, recommend that alternative.',
      'The sign is a mock of a customer digital sign. Whether shoppers follow it, and whether the crowded zone clears, is the pilot measure. The animation shows a few shoppers moving, not zone A emptying.',
    ],
  },

  // 5 ---------------------------------------------------------------------
  {
    n: 5,
    id: 'fitting-rooms',
    layout: 'stage',
    chip: 'Stage 3 of 5: Fitting rooms',
    headline: 'Reduce waiting at fitting rooms',
    sub: 'Use room occupancy sensors and camera counts outside fitting rooms, never cameras inside.',
    beats: [
      { step: 0, role: 'Problem', head: 'Hidden capacity', line: 'Customers queue even when some rooms are vacant or not ready.', icon: 'icon-tryon' },
      { step: 1, role: 'Detect', head: 'Identify availability', line: 'Combine queue counts with verified room occupancy and readiness.', icon: 'sensor-room' },
      { step: 2, role: 'Respond', head: 'Guide and assign', line: 'Show available rooms; request an attendant to verify readiness and guide the next shopper.', icon: 'icon-operate' },
    ],
    panel: {
      kind: 'fitting',
      label: 'Illustrative display',
      plan: 'art/fitting-plan.svg',
      available: 2,
      roomsTotal: 8,
      waiting: 10,
      lines: ['2 available', '8 rooms total', '10 waiting'],
      status: 'Staff verifying readiness',
      // Room states per step, rooms 1 to 8 from the west wall. 'unknown' = vacant or not ready, nobody has checked.
      rooms: [
        ['occupied', 'occupied', 'unknown', 'occupied', 'occupied', 'unknown', 'occupied', 'occupied'],
        ['occupied', 'occupied', 'check', 'occupied', 'occupied', 'check', 'occupied', 'occupied'],
        ['occupied', 'occupied', 'free', 'occupied', 'occupied', 'free', 'occupied', 'occupied'],
      ],
      roomWords: { occupied: 'Occupied', unknown: 'Vacant or not ready', check: 'Needs a check', free: 'Free' },
      motion: { webm: 'motion/m05-fitting-display.webm', poster: 'motion/m05-fitting-display.png' },
      displayFromStep: 2,
    },
    closing: { label: 'Aim', text: 'Use existing fitting-room capacity more effectively.' },
    caveats: [
      { kind: 'pill', text: 'Illustrative display' },
      { kind: 'line', text: 'No cameras inside fitting rooms. Door status alone may not prove readiness.' },
    ],
    steps: [
      { label: 'Problem: ten waiting beside rooms nobody has checked', stage: { pose: 'fit', zones: { C: 'blocked' } } },
      { label: 'Detect: sensors flag two rooms for a check', stage: { pose: 'fit', zones: { C: 'blocked' } } },
      { label: 'Respond: an attendant verifies, two rooms shown as available', stage: { pose: 'fit', zones: { C: 'blocked' } } },
    ],
    notes: [
      'No cameras inside rooms. Door status alone may not prove readiness.',
      'Problem: customers queue even when some rooms are vacant or not ready.',
      'Detect: combine queue counts with verified room occupancy and readiness.',
      'Respond: show available rooms; request an attendant to verify readiness and guide the next shopper.',
      'The source deck labelled the closing line "Result". It is an aim: nothing here has been measured.',
    ],
  },

  // 6 ---------------------------------------------------------------------
  {
    n: 6,
    id: 'checkout',
    layout: 'stage',
    chip: 'Stage 4 of 5: Checkout',
    headline: 'Prevent checkout congestion from spreading',
    sub: 'The store simulation forecasts five minutes of checkout demand. Staff act on the alert.',
    beats: [
      { step: 0, role: 'Problem', head: 'Queue grows', line: 'Customers arrive at checkout together. The line spills into an aisle.', icon: 'icon-pay' },
      { step: 1, role: 'Detect', head: 'Forecast the queue', line: 'Simulated arrivals and service rates forecast how long shoppers will block the aisle.', icon: 'sensor-pos' },
      { step: 2, role: 'Respond', head: 'Reorganise queue', line: 'Fold the line back into the checkout zone.', icon: 'tick' },
    ],
    panel: {
      kind: 'compare',
      label: 'Blocked walkway',
      // The live dashboard's walkway figures (omniflow/public/dashboard/surge.json: days and late, 64.25 s,
      // 186.625 s and 568.25 s), shown in the dashboard's own min:sec form so the two agree.
      axis: 'Minutes blocked · medians of 30 simulated runs',
      horizonSeconds: 600,
      big: { text: '1:04', seconds: 64, name: 'With OmniFlow' },
      options: [
        { name: 'With OmniFlow', seconds: 64, text: '1:04', chosen: true },
        { name: 'Same advice, acted on 2 min late', seconds: 187, text: '3:07', chosen: false },
        { name: 'Without OmniFlow', seconds: 568, text: '9:28', chosen: false },
      ],
      aside: 'Checkout wait also falls: 0:37 against 1:11.',
      fromStep: 1,
    },
    closing: {
      label: 'Simulated result',
      text: 'The sooner staff act on the alert, the less time the walkway is blocked.',
    },
    caveats: [
      { kind: 'pill', text: 'Simulated result' },
      { kind: 'line', text: 'Medians of 30 simulated 30-minute runs. Not measured in a real store.' },
    ],
    steps: [
      { label: 'Problem: the line spills into the walkway', stage: { pose: 'pay', zones: { D: 'blocked' }, walkwayHatch: true, choreo: { queue: { segment: 'queue_spill', at: 'play' } } } },
      { label: 'Detect: the queue is forecast five minutes ahead', stage: { pose: 'pay', zones: { D: 'blocked' }, walkwayHatch: true, choreo: { queue: { segment: 'queue_spill', at: 'end' } } } },
      { label: 'Respond: the line folds back, the walkway reopens', stage: { pose: 'pay', zones: { D: 'blocked' }, walkwayHatch: false, choreo: { queue: { segment: 'queue_fold', at: 'play' } } } },
    ],
    notes: [
      'The figures are the live dashboard’s: medians of 30 simulated runs, each a 30-minute festive sale surge. The bars are the total time the walkway is blocked over a whole run, not the five-minute forecast. The walkway is blocked 1:04 with OmniFlow, 3:07 when the same advice is acted on 2 minutes late and 9:28 with no action. Checkout wait is 0:37 against 1:11. These are simulation results, not measurements in a real store.',
      'With OmniFlow means the recommended action was taken on every alert in those runs, not the queue fold alone. The dashboard’s response ledger for the 30 runs counts Reorganise queue on 20 checked alerts and Open counter 3 on 22, beside signs to zone B, fitting attendants and peak preparation. The figures are for all of them together. The dashboard chart draws one of the 30 runs (1:38 against 7:03); its cards and this slide show the medians.',
      'If a judge asks about the submitted PowerPoint: it showed one five-minute incident (53 seconds after reorganising the queue, 4 min 53 sec after opening counter 3, 4 min 59 sec with no action). On 10 December the slide moved to the dashboard’s 30-run medians so the deck and the dashboard show the same numbers. The staff dispatch shown on slide 7 is a separate action, and the With OmniFlow runs include it.',
      'Problem: customers finish browsing and arrive at checkout together. The line spills into an aisle.',
      'Detect: use simulated arrivals and service rates to forecast how long shoppers will block the aisle.',
      'Respond: fold the line back into the checkout zone. An extra cashier is a separate action, and the With OmniFlow runs also open counter 3.',
    ],
  },

  // 7 ---------------------------------------------------------------------
  {
    n: 7,
    id: 'manpower',
    layout: 'stage',
    chip: 'Stage 5 of 5: Manpower',
    headline: 'Move the right staff to the right task',
    sub: 'A common staff pool connects all zones, so fixing one problem does not create another.',
    beats: [
      { step: 0, role: 'Problem', head: 'Staff imbalance', line: 'Checkout is overloaded while another task can safely wait.', icon: 'icon-operate' },
      { step: 1, role: 'Detect', head: 'Check constraints', line: 'Review staff skills, availability, workload and minimum coverage.', icon: 'sensor-skills' },
      { step: 2, role: 'Respond', head: 'Assign and verify', line: 'Send a staff task. Recheck all zones and return staff when demand falls.', icon: 'tick' },
    ],
    panel: {
      kind: 'phone',
      label: 'Staff mobile task',
      frame: 'art/phone.svg',
      task: 'Open counter 3',
      rule: 'Cashier-trained staff only.',
      flow: 'Accept task → mark ready.',
      states: ['Sent', 'Accepted', 'Ready'],
      checks: ['Skills', 'Availability', 'Workload', 'Minimum coverage'],
      motion: { lottie: 'motion/m07-task-steps.json' },
      checksFromStep: 1,
      taskFromStep: 2,
    },
    closing: { label: 'Result', text: 'Same workforce, better deployment. Payroll does not automatically fall.' },
    caveats: [
      { kind: 'pill', text: 'Mock of the staff phone task' },
      { kind: 'line', text: 'A separate action from re-laying the queue: an extra cashier is for wait time.' },
    ],
    steps: [
      { label: 'Problem: checkout overloaded while another task can wait', stage: { pose: 'staff', zones: { D: 'blocked' }, choreo: { queue: { segment: 'queue_fold', at: 'end' }, staff: { segment: 'staff_dispatch', at: 'start' } } } },
      { label: 'Detect: skills, availability, workload, minimum coverage', stage: { pose: 'staff', zones: { D: 'blocked' }, choreo: { queue: { segment: 'queue_fold', at: 'end' }, staff: { segment: 'staff_dispatch', at: 'start' } } } },
      { label: 'Respond: task sent, accepted, counter 3 ready', stage: { pose: 'staff', zones: { D: 'blocked' }, route: 'dispatch', choreo: { queue: { segment: 'queue_fold', at: 'end' }, staff: { segment: 'staff_dispatch', at: 'play' } } } },
      { label: 'Return staff when demand falls', stage: { pose: 'staff', zones: { D: 'blocked' }, choreo: { queue: { segment: 'queue_fold', at: 'end' }, staff: { segment: 'staff_return', at: 'play' } } } },
    ],
    notes: [
      'Reallocation is not payroll savings by itself. Protect minimum coverage and staff breaks.',
      'Problem: checkout is overloaded while another task can safely wait.',
      'Detect: review staff skills, availability, workload and minimum coverage.',
      'Respond: send a staff task. Recheck all zones and return staff when demand falls.',
      'Opening counter 3 is a separate action from re-laying the queue. In the 30 simulated runs behind slide 6, OmniFlow used both on checkout alerts: Open counter 3 on 22 checked alerts and Reorganise queue on 20 (the dashboard’s response ledger).',
    ],
  },

  // 8 ---------------------------------------------------------------------
  {
    n: 8,
    id: 'solution',
    layout: 'loop',
    chip: 'Complete solution: AI and 5G',
    headline: 'How OmniFlow tests a response',
    sub: 'The store model tests feasible actions and compares the forecast with subsequent simulated observations.',
    panel: {
      loop: 'art/loop.svg',
      pulse: 'motion/m08-loop-pulse.json',
      nodes: [
        { name: 'Sense', line: 'Cameras · counters · room sensors · POS', icon: 'sensor-counter' },
        { name: 'Connect', line: 'Counts only (781× less than video). Published U Mobile 5G median: 31 ms, 34.4 Mbps up (5/5 cams fit).', icon: 'wifi' },
        { name: 'Predict', line: 'Forecast occupancy, queues and demand', icon: 'sensor-heatmap' },
        { name: 'Optimise', line: 'Compare actions, staffing, stock and capacity', icon: 'sensor-skills' },
        { name: 'Act + verify', line: 'Send staff tasks and track simulated outcomes', icon: 'tick' },
      ],
      dashboardLabel: 'Illustrative dashboard',
      exampleTask: 'Example task: verify fitting room readiness',
      dashboardFromStep: 5,
    },
    gauges: [
      // On from the first step, as in the source slide: a dashboard that only appears after "Act + verify"
      // reads as the result of the loop, and the source claims no such result.
      { anchor: 'zoneA', label: 'A', role: 'Main sale', count: 22, capacity: 24, state: 'building', fromStep: 0 },
      { anchor: 'zoneB', label: 'B', role: 'Same sale stock', count: 16, capacity: 20, state: 'building', fromStep: 0 },
      { anchor: 'zoneC', label: 'C', role: 'Fitting', count: 7, capacity: 8, state: 'building', fromStep: 0 },
      { anchor: 'zoneD', label: 'D', role: 'Checkout', count: 9, capacity: 12, state: 'building', fromStep: 0 },
    ],
    closing: { label: 'Continuous cycle', text: 'observe → predict → optimise → act → verify → adapt' },
    caveats: [
      { kind: 'pill', text: 'Illustrative dashboard' },
      { kind: 'pill', text: 'Not an after picture' },
      {
        kind: 'line',
        text: 'Illustrative zone counts above. Across 30 simulated runs, OmniFlow cut walkway blockage 89%, checkout wait 48% and fitting wait 50%.',
      },
    ],
    steps: [
      { label: 'Sense', stage: { pose: 'loop', choreo: { queue: { segment: 'queue_fold', at: 'end' } } } },
      { label: 'Connect', stage: { pose: 'loop', choreo: { queue: { segment: 'queue_fold', at: 'end' } } } },
      { label: 'Predict', stage: { pose: 'loop', choreo: { queue: { segment: 'queue_fold', at: 'end' } } } },
      { label: 'Optimise', stage: { pose: 'loop', choreo: { queue: { segment: 'queue_fold', at: 'end' } } } },
      { label: 'Act + verify', stage: { pose: 'loop', choreo: { queue: { segment: 'queue_fold', at: 'end' } } } },
      { label: 'Full cycle and example task', stage: { pose: 'loop', choreo: { queue: { segment: 'queue_fold', at: 'end' } } } },
    ],
    notes: [
      'The zone counts on this diagram are illustrative. Across 30 simulated runs (medians), OmniFlow cuts walkway blockage 89% against no action (66% against acting 2 minutes late), checkout wait 48% and fitting wait 50%.',
      'Sense: cameras, counters, room sensors, POS. Connect: counts-only telemetry (781× less than video). Published 5G measurements by others (none taken on this prototype): Ookla H1 2026 U Mobile 5G median (31 ms, 34.38 Mbps up, 348.73 Mbps down, as reported by Malaysian Wireless), IFIP Networking 2024 (7,310 commercial 5G cells: 24.2 Mbps median up vs 14.0 Mbps on 4G, 75.7% vs 59.5% at 10+ Mbps) and ACM SIGCOMM 2022 mmWave walking traces (14.5 ms median RTT on 5G vs 34.2 ms on 4G). Predict: forecast occupancy, queues and demand. Optimise: compare actions, staffing, stock and capacity. Act and verify: send staff tasks and track simulated outcomes.',
      'Verification happens inside the simulation. The dashboard is not an after picture: do not say every zone drops under its limit.',
      'Why 5G: temporary festive checkouts and roaming floor staff are not wired in. Counts-only telemetry (2.88 MB vs 2.25 GB continuous 5-camera video) works on every link; what 5G adds is uplink room for live video from all 5 cameras when counts go uncertain (5/5 on 5G vs 0/5 on busy Wi-Fi or poor 4G). In the outage sweep (one simulated run, the dashboard’s charted run, not the 30-run median of 1:04 on slide 6), losing the uplink for 30 to 60 s raises walkway blockage from 1:38 to 4:42–4:48 (with repeated floor checks). Our live Durable Object relay delivered 16 of 16 counts at 46.5 ms median RTT on Wi-Fi; a phone on a 5G network is not yet tested.',
    ],
  },

  // 9 ---------------------------------------------------------------------
  {
    n: 9,
    id: 'value',
    layout: 'value',
    chip: 'Benefit and sustainability',
    headline: 'What eight avoided paid hours could be worth',
    sub: 'Both simulation runs use the same staff-hours. This separate scheduling example estimates possible gross savings.',
    panel: {
      chartLabel: 'Illustrative 8-hour sale period',
      rows: [
        { name: 'Fixed schedule', hours: [6, 6, 6, 6, 6, 6, 6, 6], total: 48, fromStep: 0 },
        { name: 'Demand-based', hours: [4, 4, 6, 6, 6, 6, 4, 4], total: 40, fromStep: 1 },
      ],
      legend: 'Each block = staffing level for one hour; totals = staff-hours.',
      savingLabel: 'Hypothetical gross savings',
      saving: 'RM96 / day',
      sum: '8 staff-hours × RM12/hour',
      period: 'RM1,152 over 12 sale days',
      scope: 'per outlet',
      motion: { webm: 'motion/m09-rm96.webm', poster: 'motion/m09-rm96.png' },
      savingFromStep: 2,
      benefits: {
        label: 'Benefit and sustainability',
        items: [
          { head: 'People', line: '30-run medians: 89% less blocked vs no action (66% vs 2 min late), 48% less checkout wait, +12 served.' },
          { head: 'Resources', line: 'Same 6 staff, 3 counters and 8 rooms redeployed; 50% less fitting wait. Adds 5 cameras and a mobile link.' },
          { head: 'Data & energy', line: '781× less data than video (2.88 MB vs 2.25 GB), 0 stored frames. Occupancy-led cooling: untested idea.' },
        ],
      },
    },
    caveats: [
      { kind: 'pill', text: 'Hypothetical gross savings' },
      { kind: 'pill', text: 'Not a simulation result' },
      {
        kind: 'line',
        text: 'The pilot must verify avoided paid hours or overtime, minimum coverage and service quality. Technology costs reduce any net saving.',
      },
    ],
    steps: [
      { label: 'Fixed schedule: 48 staff-hours', stage: { pose: 'backdrop', veil: 1 } },
      { label: 'Demand-based: 40 staff-hours', stage: { pose: 'backdrop', veil: 1 } },
      { label: 'Eight hours at RM12: RM96 a day, gross and hypothetical', stage: { pose: 'backdrop', veil: 1 } },
    ],
    notes: [
      'Fixed 48 staff-hours versus 40. RM12 is an assumed fully variable hourly labour cost. Savings are gross and hypothetical.',
      'Both simulation runs use the same staff-hours, so this is a separate worked example and not a simulation result. Payroll does not automatically fall.',
      'Benefit and sustainability: across 30 simulated festive runs (medians), walkway blockage falls 89% against no action (1:04 vs 9:28) and 66% against the same advice acted on 2 minutes late (1:04 vs 3:07), checkout wait falls 48% (0:37 vs 1:11), fitting wait falls 50% (0:59 vs 1:59), and +12 more shoppers are served (133 vs 121) with the same 6 staff, 3 counters and 8 fitting rooms. Hardware added: 5 cameras, an on-site computer and a mobile link. Data: edge-only counts use 2.88 MB vs 2.25 GB estimated 5-camera video (781× less data, 0 frames stored). Energy is not measured; occupancy-led cooling is an untested idea for a later pilot.',
    ],
  },

  // 10 --------------------------------------------------------------------
  {
    n: 10,
    id: 'evidence',
    layout: 'evidence',
    chip: 'Demo, AI tool proof and next step',
    headline: 'What we built and tested',
    sub: 'Open the virtual store to compare checkout decisions. Use the mobile trial to send camera counts to a floor supervisor.',
    panel: {
      codebuddy: {
        label: 'CodeBuddy / implementation',
        image: 'evidence/codebuddy-test-fix.png',
        alt: 'CodeBuddy modifying the acceptance test and reporting a 240-second limit for the eight-seed comparison.',
        caption:
          'Tencent CodeBuddy fixed the timeout in the eight-seed comparison test. It also added comparison measures for time over capacity, people served and staff-hours.',
      },
      demosLabel: 'Try the demos',
      demos: [
        { text: 'Open the 3D festive store twin', url: LINKS.twin, image: 'evidence/twin-checkout.jpg', alt: 'The OmniFlow store twin with its Simulation pill, a queue blocking the walkway and the staff phone task.' },
        { text: 'Open the 5-criteria analytics dashboard', url: LINKS.dashboard, icon: 'sensor-heatmap', note: '30-run medians, public-clip camera test, published 5G benchmarks and response ledger.' },
        { text: 'Open the mobile uplink trial', url: LINKS.trial, icon: 'phone-small', note: 'Live relay 16/16 (46.5 ms Wi-Fi); 5G handset not yet tested. Published 5G: Ookla, IFIP ’24, SIGCOMM ’22.' },
      ],
      next: {
        label: 'Scale and next step',
        items: [
          { head: 'Adopter', line: 'A fashion retailer’s store team, starting with one outlet’s floor supervisor.' },
          { head: 'Needs', line: '5 edge cameras (counts only), room sensors, POS feed and staff phones on 5G.' },
          { head: 'Risks and limits', line: 'Count accuracy, staff uptake and privacy. Store simulated; 5G benchmarks published by others.' },
          { head: 'First real test', line: 'Phone on 5G relay check, then one festive weekend pilot (walkway, forecast, hours).' },
        ],
      },
    },
    caveats: [{ kind: 'pill', text: 'Simulation prototype' }],
    steps: [{ label: 'Evidence and live demos', stage: { pose: 'backdrop', veil: 1 } }],
    notes: [
      'CodeBuddy applied a 240-second timeout to the eight-seed comparison only, preserving the seeds and assertions. The screenshot shows the code edit in its native desktop session. The production uplink trial used Wi-Fi. A physical handset run is needed before attributing any effect to 5G. Team 12, Space Canai: Naim (builder), Umeysh, Waiyy and Yen (learners).',
      'How CodeBuddy supported development: it read the acceptance test, raised the timeout for the slow eight-seed comparison only, and added comparison measures to the test (time over capacity, people served, staff-hours).',
      'Scale and next step: the adopter is a fashion retailer’s store operations team, starting with one outlet’s floor supervisor. Deployment needs cameras that send counts and never video, people counters at the entrance, fitting-room occupancy sensors, a POS feed and staff phones on 5G. Risks: count accuracy, whether staff take up the tasks, and privacy (counts only, no cameras inside fitting rooms). The first real test is one outlet over one festive weekend, run first with the physical 5G handset trial, checking queue forecast accuracy and paid hours.',
    ],
  },
]
