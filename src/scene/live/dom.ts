/**
 * Screen-space DOM that rides on the 3D model (gauges, role tags, pins,
 * measurements). Kept as real DOM so type stays sharp at any camera distance.
 * The elements are written to directly from the frame loop, so their styling
 * lives in one stylesheet with state carried by data attributes.
 */
import { Vector3, type Camera, type Object3D } from 'three'
import { color, ease, font, shadow } from '../../theme/tokens'

const projected = new Vector3()

/**
 * Projects to whole pixels: a card parked on half a pixel renders soft type.
 * Returns a fresh pair each call because drei keeps the previous one to compare against.
 */
export function crispPosition(el: Object3D, camera: Camera, size: { width: number; height: number }): number[] {
  projected.setFromMatrixPosition(el.matrixWorld).project(camera)
  return [Math.round((projected.x * 0.5 + 0.5) * size.width), Math.round((-projected.y * 0.5 + 0.5) * size.height)]
}

/** A state colour deepened toward ink, for small type on a white card where the raw token would be too light to read. */
export function inkedText(hex: string, keepPercent: number): string {
  return `color-mix(in srgb, ${hex} ${keepPercent}%, ${color.ink})`
}

const STYLE_ID = 'omniflow-live-layers'

const css = `
.ofl-anchor { position: absolute; left: 0; bottom: 0; width: 0; display: flex; justify-content: center; pointer-events: none; }
.ofl-anchor[data-side='right'], .ofl-anchor[data-side='left'] { bottom: auto; top: 0; align-items: center; height: 0; }
.ofl-anchor[data-side='on'] { bottom: auto; top: 0; align-items: center; height: 0; }
.ofl-anchor[data-side='right'] { justify-content: flex-start; }
.ofl-anchor[data-side='left'] { justify-content: flex-end; }

.ofl-seat { position: absolute; left: 0; top: 0; pointer-events: none; }
.ofl-gauge {
  position: relative; display: flex; align-items: center; gap: 9px; width: max-content;
  padding: 5px 16px 5px 5px;
  background: ${color.card}; border: 1px solid ${color.line}; border-radius: 999px; box-shadow: ${shadow.card};
  font-family: ${font.family}; font-variant-numeric: tabular-nums; color: ${color.ink}; white-space: nowrap;
  transition: opacity 260ms ${ease.out}, background-color 300ms ${ease.out}, border-color 300ms ${ease.out};
}
.ofl-gauge[data-hide='1'] { display: none; }
.ofl-gauge[data-away='1'] { visibility: hidden; }
/* The camera is gliding to another view: gone quickly, back gently once it rests. */
.ofl-gauge[data-travel='1'] { opacity: 0; transition: opacity 110ms linear; }
.ofl-gauge[data-blind='1'] { border-style: dashed; border-color: ${color.inkFaint}; }
/* A place that is not clear carries its state colour on its edge, whatever stage is selected. */
.ofl-gauge[data-warn='1'] { border-color: color-mix(in srgb, var(--ofl-state, ${color.line}) 62%, ${color.card}); }
/* The place the open alert is about: one step heavier, a full edge in the state colour and a breath of it inside. */
.ofl-gauge[data-alert='1'] {
  border-color: var(--ofl-state, ${color.line}); background: color-mix(in srgb, var(--ofl-state, ${color.card}) 9%, ${color.card});
  box-shadow: ${shadow.card}, 0 0 0 2px var(--ofl-state, transparent);
}
.ofl-lead { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; }
.ofl-lead::before {
  content: ''; position: absolute; left: 0; right: 0; top: -1px; height: 2px;
  background: ${color.inkSoft}; border-radius: 1px; box-shadow: 0 0 0 1px rgba(255,255,255,0.8);
}
.ofl-lead::after {
  content: ''; position: absolute; right: -5px; top: -5px; width: 10px; height: 10px; box-sizing: border-box;
  background: ${color.card}; border: 2.5px solid var(--ofl-state, ${color.inkSoft}); border-radius: 50%;
  box-shadow: 0 0 0 1px rgba(255,255,255,0.8);
  transition: border-color 300ms ${ease.out};
}
.ofl-ring { display: block; flex: none; width: 52px; height: 52px; overflow: visible; }
.ofl-arc { transition: stroke-dashoffset 420ms ${ease.out}, stroke-dasharray 420ms ${ease.out}, stroke 300ms ${ease.out}, opacity 300ms ${ease.out}; }
.ofl-fade { transition: opacity 300ms ${ease.out}; }
.ofl-mark { color: ${color.ink}; }
.ofl-mark text { fill: ${color.ink}; font-family: ${font.family}; font-size: 19px; font-weight: 800; letter-spacing: 0; }
.ofl-body { display: flex; flex-direction: column; gap: 4px; min-width: 40px; }
.ofl-row { display: flex; align-items: baseline; }
.ofl-num { font-size: 24px; line-height: 0.92; font-weight: 700; letter-spacing: -0.035em; }
.ofl-gauge[data-blind='1'] .ofl-num { color: ${color.uncertain}; }
.ofl-cap { margin-left: 3px; font-size: 12px; line-height: 1; font-weight: 600; color: ${color.inkSoft}; }
.ofl-gauge[data-blind='1'] .ofl-cap { color: ${color.uncertain}; }
.ofl-unit { margin-left: 3px; font-size: 12px; line-height: 1; font-weight: 600; color: ${color.inkSoft}; }
.ofl-state { display: flex; align-items: center; gap: 4px; }
.ofl-glyphs { flex: none; display: flex; }
.ofl-glyphs span { display: flex; }
.ofl-glyphs svg { display: block; }
.ofl-word { font-size: 12px; line-height: 1; font-weight: 600; }

/* One short pulse when a zone changes state: the ring swells once and the pill's edge takes the new colour, then lets go. */
@keyframes ofl-ring-a { 0% { transform: scale(1); } 35% { transform: scale(1.2); } 100% { transform: scale(1); } }
@keyframes ofl-ring-b { 0% { transform: scale(1); } 35% { transform: scale(1.2); } 100% { transform: scale(1); } }
@keyframes ofl-edge-a { 0% { box-shadow: ${shadow.card}, 0 0 0 3px var(--ofl-state); } 100% { box-shadow: ${shadow.card}, 0 0 0 3px transparent; } }
@keyframes ofl-edge-b { 0% { box-shadow: ${shadow.card}, 0 0 0 3px var(--ofl-state); } 100% { box-shadow: ${shadow.card}, 0 0 0 3px transparent; } }
.ofl-gauge[data-pulse='a'] { animation: ofl-edge-a 1200ms ${ease.out}; }
.ofl-gauge[data-pulse='b'] { animation: ofl-edge-b 1200ms ${ease.out}; }
.ofl-gauge[data-pulse='a'] .ofl-ring { animation: ofl-ring-a 520ms ${ease.out}; }
.ofl-gauge[data-pulse='b'] .ofl-ring { animation: ofl-ring-b 520ms ${ease.out}; }
@media (prefers-reduced-motion: reduce) {
  .ofl-gauge[data-pulse], .ofl-gauge[data-pulse] .ofl-ring { animation: none; }
}

/*
 * The small form, the same wherever it appears: the ring with its mark, the count over its limit and the state's
 * glyph, no word. Every pill but the alert's own takes it, and all of them when two stores are side by side.
 * The one thing written in the word's place is the age of a number the store can no longer see.
 */
.ofl-gauge[data-compact='1'] { gap: 5px; padding: 3px 9px 3px 3px; }
.ofl-gauge[data-compact='1'] .ofl-ring { width: 32px; height: 32px; }
.ofl-gauge[data-compact='1'] .ofl-track { stroke-width: 6.5px; }
.ofl-gauge[data-compact='1'] .ofl-mark { transform: scale(1.22); transform-origin: 26px 26px; }
.ofl-gauge[data-compact='1'] .ofl-word { display: none; }
.ofl-gauge[data-compact='1'][data-blind='1'] .ofl-word { display: block; font-variant-numeric: tabular-nums; }
.ofl-gauge[data-compact='1'] .ofl-body { flex-direction: row; align-items: center; gap: 5px; min-width: 0; }
.ofl-gauge[data-compact='1'] .ofl-num { font-size: 17px; line-height: 1; }
.ofl-gauge[data-compact='1'] .ofl-cap { font-size: 12px; margin-left: 2px; }
.ofl-gauge[data-compact='1'] .ofl-lead::after { right: -4px; top: -4px; width: 8px; height: 8px; border-width: 2px; }

.ofl-tag {
  position: relative; flex: none; display: flex; align-items: center; gap: 4px; margin-bottom: 13px; padding: 4px 9px 4px 7px;
  border-radius: 999px; font-family: ${font.family}; font-size: 13px; line-height: 1; font-weight: 700; letter-spacing: 0.01em;
  color: ${color.card}; background: ${color.system}; border: 2px solid ${color.card};
  box-shadow: 0 2px 6px rgba(20,23,28,0.28);
  transition: opacity 260ms ${ease.out}, transform 260ms ${ease.out}, background 260ms ${ease.out}, color 260ms ${ease.out};
}
.ofl-tag::after {
  content: ''; position: absolute; left: 50%; top: 100%; width: 2px; height: 10px; margin: 2px 0 0 -1px;
  background: ${color.system}; border-radius: 1px; box-shadow: 0 0 0 1px ${color.card};
}
.ofl-tag svg { flex: none; display: block; }
/* Beside the person instead of above: the stem turns to point at them. */
.ofl-anchor[data-side='right'] .ofl-tag, .ofl-anchor[data-side='left'] .ofl-tag { margin: 0 calc(16px + var(--ofl-away, 0px)); }
.ofl-anchor[data-side='right'] .ofl-tag::after {
  left: auto; right: 100%; top: 50%; width: calc(10px + var(--ofl-away, 0px)); height: 2px; margin: -1px 4px 0 0;
}
.ofl-anchor[data-side='left'] .ofl-tag::after {
  left: 100%; top: 50%; width: calc(10px + var(--ofl-away, 0px)); height: 2px; margin: -1px 0 0 4px;
}
.ofl-tag[data-show='0'] { opacity: 0; transform: translateY(4px) scale(0.9); }
.ofl-tag[data-tone='asked'] { color: ${color.system}; background: ${color.card}; border-color: ${color.system}; }

/* The length of a dispatch route, written on its line: the line's own blue, solid once somebody is on the way. */
.ofl-length {
  flex: none; display: flex; align-items: baseline; gap: 2px; padding: 3px 7px; border-radius: 999px;
  background: ${color.system}; color: ${color.card}; border: 2px solid ${color.card};
  font-family: ${font.family}; font-variant-numeric: tabular-nums; font-size: 13px; line-height: 1; font-weight: 700;
  letter-spacing: -0.01em; white-space: nowrap; box-shadow: 0 1px 4px rgba(20,23,28,0.24);
  transition: opacity 200ms ${ease.out}, background 260ms ${ease.out}, color 260ms ${ease.out};
}
.ofl-length i { font-style: normal; font-weight: 600; font-size: 12px; }
.ofl-length[data-show='0'] { opacity: 0; }
.ofl-length[data-tone='asked'] { color: ${color.system}; background: ${color.card}; border-color: ${color.system}; }

.ofl-rate {
  flex: none; display: flex; align-items: center; gap: 5px; margin-bottom: 6px; padding: 4px 10px 4px 7px; border-radius: 999px;
  background: ${color.card}; border: 1px solid ${color.line}; box-shadow: 0 1px 3px rgba(20,23,28,0.16);
  font-family: ${font.family}; font-variant-numeric: tabular-nums; font-size: 15px; line-height: 1; font-weight: 700;
  color: ${color.ink}; white-space: nowrap;
  transition: opacity 320ms ${ease.out}, transform 320ms ${ease.out};
}
.ofl-rate svg { flex: none; color: ${color.inkSoft}; }
.ofl-rate i { font-style: normal; font-size: 12px; font-weight: 600; color: ${color.inkSoft}; }
.ofl-rate[data-show='0'] { opacity: 0; transform: translateY(5px); }
`

/** Adds the live-layer stylesheet to the page once. */
export function ensureLiveStyles(): void {
  if (document.getElementById(STYLE_ID)) return
  const el = document.createElement('style')
  el.id = STYLE_ID
  el.textContent = css
  document.head.appendChild(el)
}
