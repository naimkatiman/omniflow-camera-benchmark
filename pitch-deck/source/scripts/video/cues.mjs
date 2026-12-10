// The demo video's running order, shared by the recorders (picture) and the scorer (sound).

/** Deck time in ms from the first frame of the title clip: [at, slide, step]. */
export const CUES = [
  [3900, 2, 0],
  [4700, 2, 2],
  [5300, 2, 4],
  [5900, 2, 6],
  [7100, 3, 0],
  [7700, 3, 1],
  [8300, 3, 2],
  [9900, 4, 0],
  [10500, 4, 1],
  [11100, 4, 2],
  [12700, 5, 0],
  [13300, 5, 1],
  [13900, 5, 2],
  [15500, 6, 0],
  [16300, 6, 1],
  [17100, 6, 2],
  [18900, 7, 0],
  [19500, 7, 2],
  [21000, 8, 0],
  [21400, 8, 1],
  [21800, 8, 2],
  [22200, 8, 3],
  [22600, 8, 4],
  [23000, 8, 5],
]
/**
 * Deck time in ms of the cut to the live twin's analytics dashboard, which closes the video.
 * The deck recording runs DASHBOARD_TAIL ms past it, for the transition.
 */
export const DASHBOARD_AT = 24000
export const DASHBOARD_TAIL = 600
/** Seconds the slide from the deck to the dashboard takes, centred on DASHBOARD_AT. */
export const DASHBOARD_XFADE = 0.5
/** The dashboard page filmed for the closing shot. */
export const DASHBOARD_URL = 'https://omniflow.m-naim.workers.dev/dashboard/'
/**
 * The closing shot's camera, in seconds from the start of the slide to the dashboard (DASHBOARD_XFADE / 2 before the cut): the whole page, then a glide in to the three wait and
 * walkway results and the walkway chart. `frame` is the final view in page pixels at 1920x1080.
 */
export const DASHBOARD_CAMERA = { hold: 2.3, move: 1.1, frame: { x: 4, y: 226, width: 1464 } }
/** Deck time in ms at which the video ends (the dashboard runs from DASHBOARD_AT to here). */
export const END = 29500
/** Seconds trimmed off the front of the recording: Chrome stalls once while the title clip's first frames decode. */
export const START_S = 0.35
