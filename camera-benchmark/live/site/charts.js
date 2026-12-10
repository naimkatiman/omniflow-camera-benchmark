// The two small charts under the bench. Plain elements sized by custom properties, so they reflow with the card.

const NS = 'http://www.w3.org/2000/svg';
function icon(markup, className) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', className === 'of-glyph' ? '0 0 16 16' : '0 0 24 24');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = markup;
  return svg;
}

// Sender: one slot per sample in the replay, a bar per acknowledged sample, its height the HTTP round trip.
export function roundTripChart(host) {
  const median = document.createElement('span');
  median.className = 't-median';
  let slots = [];
  return (total, times, middle) => {
    const count = Math.max(total, times.length);
    if (slots.length !== count) {
      slots = Array.from({ length: count }, () => {
        const slot = document.createElement('span');
        slot.className = 't-slot';
        return slot;
      });
      host.replaceChildren(...slots, median);
    }
    // One slow request must not flatten the other bars: the scale stops at four medians and a bar past it is drawn broken.
    const peak = Math.max(10, ...times);
    const top = middle === null ? peak : Math.min(peak, Math.max(10, middle * 4));
    const share = value => (value > top ? 1 : value / top / 1.12).toFixed(3);
    slots.forEach((slot, i) => {
      const done = i < times.length;
      slot.classList.toggle('is-done', done);
      if (!done) {
        slot.removeAttribute('data-tip');
        return slot.replaceChildren();
      }
      slot.dataset.tip = times[i] + ' ms';
      slot.dataset.tipPos = 'above';
      const bar = slot.firstElementChild || slot.appendChild(document.createElement('i'));
      bar.style.setProperty('--v', share(times[i]));
      bar.classList.toggle('is-over', times[i] > top);
    });
    median.hidden = middle === null;
    if (middle === null) return;
    median.style.setProperty('--v', share(middle));
    median.style.setProperty('--w', (times.length / count).toFixed(3));
  };
}

// Supervisor: the latest samples this tab has seen. Checkout count above the line, passage count below,
// each column tinted by the alert state the service reported with it, and a mark where an alert or a decision fell.
const CHECK = '<path d="M20 6 9 17l-5-5"/>';
const CROSS = '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>';
export function sampleChart(host, glyphs, limit = 32) {
  const legend = document.createElement('span');
  legend.className = 't-legend';
  for (const word of ['Checkout', 'Passage']) legend.appendChild(document.createElement('span')).textContent = word;
  return samples => {
    const shown = samples.slice(-limit);
    const top = Math.max(5, ...shown.map(s => Math.max(s.queue, s.passage)));
    const columns = Array.from({ length: limit }, (_, i) => {
      const column = document.createElement('span');
      const sample = shown[i];
      column.className = 't-col' + (sample ? ' is-done' : '') + (sample && !['clear', 'idle'].includes(sample.level) ? ' is-' + sample.level : '');
      if (!sample) return column;
      const queue = column.appendChild(document.createElement('i'));
      queue.className = 't-col__q';
      queue.style.setProperty('--v', (sample.queue / top).toFixed(3));
      const passage = column.appendChild(document.createElement('i'));
      passage.className = 't-col__p';
      passage.style.setProperty('--v', (sample.passage / top).toFixed(3));
      if (sample.decision) column.appendChild(icon(sample.decision === 'confirm' ? CHECK : CROSS, 'of-ico'));
      else if (sample.alert) column.appendChild(icon(glyphs.blocked, 'of-glyph'));
      return column;
    });
    host.replaceChildren(legend, ...columns);
  };
}
