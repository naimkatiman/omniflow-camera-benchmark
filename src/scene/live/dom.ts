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
.ofl-anchor[data-side='right'] { justify-content: flex-start; }
.ofl-anchor[data-side='left'] { justify-content: flex-end; }

.ofl-seat { position: absolute; left: 0; top: 0; pointer-events: none; }
.ofl-gauge {
  position: relative; display: flex; align-items: center; gap: 10px; width: max-content;
  padding: 5px 17px 5px 5px;
  background: ${color.card}; border: 1px solid ${color.line}; border-radius: 999px; box-shadow: ${shadow.card};
  font-family: ${font.family}; font-variant-numeric: tabular-nums; color: ${color.ink}; white-space: nowrap;
  transition: opacity 320ms ${ease.out};
}
.ofl-gauge[data-show='0'] { opacity: 0; }
.ofl-gauge[data-hide='1'] { display: none; }
.ofl-gauge[data-away='1'] { visibility: hidden; }
.ofl-gauge[data-blind='1'] { border-style: dashed; border-color: ${color.inkFaint}; }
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
.ofl-body { display: flex; flex-direction: column; gap: 4px; min-width: 42px; }
.ofl-row { display: flex; align-items: baseline; }
.ofl-num { font-size: 26px; line-height: 0.92; font-weight: 700; letter-spacing: -0.035em; }
.ofl-gauge[data-blind='1'] .ofl-num { color: ${color.uncertain}; }
.ofl-cap { margin-left: 3px; font-size: 12px; line-height: 1; font-weight: 600; color: ${color.inkSoft}; }
.ofl-word { display: flex; align-items: center; gap: 6px; font-size: 12px; line-height: 1; font-weight: 600; }
.ofl-pair { align-items: center; gap: 5px; }
.ofl-pair svg { flex: none; color: ${color.inkSoft}; }
.ofl-gauge[data-blind='1'] .ofl-pair svg { display: none; }
.ofl-forecast {
  display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px 2px 5px;
  border: 1px dashed ${color.system}; border-radius: 999px; color: ${color.system};
  font-size: 12px; line-height: 1; font-weight: 700;
}
.ofl-forecast i { font-style: normal; font-weight: 600; opacity: 0.72; }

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

.ofl-gauge[data-compact='1'] { gap: 6px; padding: 3px 10px 3px 3px; }
.ofl-gauge[data-compact='1'] .ofl-ring { width: 26px; height: 26px; }
.ofl-gauge[data-compact='1'] .ofl-icons, .ofl-gauge[data-compact='1'] .ofl-word { display: none; }
.ofl-gauge[data-compact='1'] .ofl-body { min-width: 0; }
.ofl-gauge[data-compact='1'] .ofl-num { font-size: 16px; line-height: 1; }
.ofl-gauge[data-compact='1'] .ofl-cap { font-size: 11px; margin-left: 2px; }
.ofl-gauge[data-compact='1'] .ofl-pair { gap: 3px; }
.ofl-gauge[data-compact='1'] .ofl-lead::after { right: -3px; top: -3px; width: 6px; height: 6px; border-width: 1.5px; }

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
.ofl-tag[data-show='0'] { opacity: 0; transform: translateY(4px) scale(0.9); }
.ofl-tag[data-tone='asked'] { color: ${color.system}; background: ${color.card}; border-color: ${color.system}; }

.ofl-measure {
  flex: none; display: flex; align-items: center; gap: 4px; margin: 0 9px; padding: 3px 8px 3px 6px; border-radius: 999px;
  background: ${color.card}; border: 1px solid ${color.line}; box-shadow: 0 1px 3px rgba(20,23,28,0.16);
  font-family: ${font.family}; font-variant-numeric: tabular-nums; font-size: 13px; line-height: 1; font-weight: 700;
  letter-spacing: -0.01em; white-space: nowrap;
  transition: opacity 280ms ${ease.out}, color 280ms ${ease.out};
}
.ofl-measure i { font-style: normal; font-weight: 600; margin-left: -2px; opacity: 0.78; }
.ofl-measure svg { flex: none; display: block; }
.ofl-measure[data-show='0'] { opacity: 0; }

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
