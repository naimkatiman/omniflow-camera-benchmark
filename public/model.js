// A single waiting line feeds the staffed tills. Durations use the state
// during each second, before arrivals and service at the next second boundary.
export function simulateMinute(startWaiting, arrivals, lanes) {
  let waiting = startWaiting;
  let passageSeconds = 0;
  let entranceSeconds = 0;
  let served = 0;
  for (let second = 1; second <= 60; second++) {
    if (waiting > 5) passageSeconds++;
    if (waiting > 8) entranceSeconds++;
    waiting += Math.floor(second * arrivals / 60) - Math.floor((second - 1) * arrivals / 60);
    if (second % 10 === 0) {
      const called = Math.min(waiting, lanes);
      served += called;
      waiting -= called;
    }
  }
  return {waiting, arrivals, served, lanes, passageSeconds, entranceSeconds};
}
