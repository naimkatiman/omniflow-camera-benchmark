// A single waiting line feeds the staffed tills. Durations use the state
// during each second, before arrivals and service at the next second boundary.
export function simulateMinute(startWaiting, arrivals, lanes, seconds = 60) {
  let waiting = startWaiting;
  let passageSeconds = 0;
  let entranceSeconds = 0;
  let served = 0;
  for (let second = 1; second <= seconds; second++) {
    if (waiting > 5) passageSeconds++;
    if (waiting > 8) entranceSeconds++;
    waiting += Math.floor(second * arrivals / 60) - Math.floor((second - 1) * arrivals / 60);
    if (second % 10 === 0) {
      const called = Math.min(waiting, lanes);
      served += called;
      waiting -= called;
    }
  }
  return {waiting, arrivals: Math.floor(seconds * arrivals / 60), served, lanes, passageSeconds, entranceSeconds};
}

// The first five people fit in the queue zone, the next three stand in the passage
// and anyone after that reaches the entrance.
export const QUEUE_ZONE = 5;
export const PASSAGE_ZONE = 3;

// One word for each crowd state, the same five the store twin uses.
export const STATE_WORD = {clear: 'Clear', building: 'Building', spilling: 'Spilling', blocked: 'Blocked', uncertain: 'Link lost'};

// The floor as a whole: blocked once anyone stands in the passage,
// building from three quarters of the queue zone (the twin's threshold).
export function floorState(waiting) {
  return waiting > QUEUE_ZONE ? 'blocked' : waiting >= QUEUE_ZONE * .75 ? 'building' : 'clear';
}

// The same count split across the three zones, each with its own state:
// a queue past its zone is spilling, and anyone standing in a public route blocks it.
export function zoneReadings(waiting) {
  const passage = Math.max(0, Math.min(PASSAGE_ZONE, waiting - QUEUE_ZONE));
  const entrance = Math.max(0, waiting - QUEUE_ZONE - PASSAGE_ZONE);
  const queue = Math.min(QUEUE_ZONE, waiting);
  return {
    checkout: {count: queue, capacity: QUEUE_ZONE, state: waiting > QUEUE_ZONE ? 'spilling' : queue >= QUEUE_ZONE * .75 ? 'building' : 'clear'},
    passage: {count: passage, capacity: PASSAGE_ZONE, state: passage ? 'blocked' : 'clear'},
    entrance: {count: entrance, capacity: PASSAGE_ZONE, state: entrance ? 'blocked' : 'clear'}
  };
}
