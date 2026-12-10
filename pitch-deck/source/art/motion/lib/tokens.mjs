// Shared tokens for every motion piece. Colours, type and easing come from the deck identity
// (docs/DECK_SPEC.md, "Identity"); nothing else is allowed on screen.

export const FPS = 30;

export const C = {
  paper: '#F4F5F7',
  model: '#FBFBFC',
  floor: '#E9EBEE',
  ink: '#14171C',
  inkSoft: '#5B6472',
  inkFaint: '#9AA2AE',
  line: '#DDE1E6',
  card: '#FFFFFF',
  blue: '#2F5BEA',
  blueSoft: '#E8EDFD',
  clear: '#1E9E6A',
  building: '#F2A900',
  spilling: '#F26A1B',
  blocked: '#E5352B',
  uncertain: '#8A93A0',
  gold: '#D9A441',
  maroon: '#6B1329',
  raya: '#1F6F5C',
};

export const PALETTE = Object.values(C);

export const FONT = 'Plus Jakarta Sans';
// Weights used. The variable TTF exposes these named instances to EffectCraft.
export const W = { medium: 'Medium', semi: 'SemiBold', bold: 'Bold', heavy: 'ExtraBold' };

// Type scale for a 720 x 520 piece. Labels never under 28 px, main numerals 96 px or more.
export const T = { label: 28, body: 30, line: 36, head: 80, numeral: 132 };

// Easing as cubic-bezier control points.
//   out:   the identity's interface ease, cubic-bezier(0.22, 1, 0.36, 1)
//   inout: the stage's glide ease (ease-in-out cubic), used only for the loop pulse lap
//   soft:  constant start, eased stop; the "time passes" clock of the walkway bars
export const EASE = {
  out: [0.22, 1, 0.36, 1],
  inout: [0.65, 0, 0.35, 1],
  soft: [0.3, 0.3, 0.3, 1],
};

// Move length in frames: 240 to 420 ms at 30 fps.
export const MOVE = { short: 8, base: 11, long: 12 };

export const HOLD_MIN = 12; // frames every piece holds its last frame, at least
