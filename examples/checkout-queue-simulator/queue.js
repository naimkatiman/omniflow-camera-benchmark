/**
 * Simulate a FIFO checkout queue.
 *
 * @param {Array<{arrival:number, service:number}>} shoppers
 *   Array of shoppers sorted by arrival time (ascending), each with
 *   `arrival` and `service` times in seconds.
 * @param {number} lanes
 *   Number of checkout lanes available.
 * @returns {Array<{arrival:number, service:number, start:number, end:number, wait:number, lane:number}>}
 *   One row per shopper describing the simulated checkout schedule.
 */
function schedule(shoppers, lanes) {
  // freeAt[i] = the time when lane i (0-based) becomes free
  const freeAt = new Array(lanes).fill(0);
  const rows = [];

  for (let i = 0; i < shoppers.length; i++) {
    const { arrival, service } = shoppers[i];

    // Find the earliest free lane; tie-break by lower lane number.
    let chosen = 0;
    for (let l = 1; l < lanes; l++) {
      if (freeAt[l] < freeAt[chosen]) {
        chosen = l;
      }
    }

    const start = Math.max(freeAt[chosen], arrival);
    const end = start + service;
    const wait = start - arrival;

    freeAt[chosen] = end;

    rows.push({
      arrival,
      service,
      start,
      end,
      wait,
      lane: chosen + 1, // one-based lane number
    });
  }

  return rows;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { schedule };
}
