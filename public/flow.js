'use strict';

// A single waiting line feeds the staffed tills. Durations use the state
// during each second, before arrivals and service at the next second boundary.
function simulateMinute(startWaiting, arrivals, lanes) {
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

const field = id => document.getElementById(id);
const write = (id, text) => { field(id).textContent = text; };
const normal = simulateMinute(3, 6, 1);
const surge = simulateMinute(normal.waiting, 12, 1);
const names = ['Ordinary flow', 'Checkout rush', 'Staffed response'];
let stage = 0;
let interrupted = false;

function timestamp(seconds) {
  const minute = String(Math.floor(seconds / 60)).padStart(2, '0');
  const second = String(seconds % 60).padStart(2, '0');
  return '12:' + minute + ':' + second + ' MYT';
}

function draw() {
  const demand = Number(field('demand').value);
  const one = simulateMinute(surge.waiting, demand, 1);
  const two = simulateMinute(surge.waiting, demand, 2);
  const windows = [normal, surge, two];
  const current = windows[stage];
  const now = (stage + 1) * 60;
  const lastSeen = interrupted ? now - 10 : now;
  const unknown = 'Unknown';
  const inPassage = Math.min(3, Math.max(0, current.waiting - 5));
  const atEntrance = Math.max(0, current.waiting - 8);
  write('scenario-name', names[stage]);
  write('demand-value', String(demand));
  write('flow-time', timestamp(now));
  write('last-seen', timestamp(lastSeen));
  write('link-status', interrupted ? 'Updates missing for 10 s' : 'Current sample received');
  write('link-toggle', interrupted ? 'Restore updates' : 'Interrupt uplink');
  field('link-toggle').setAttribute('aria-pressed', String(interrupted));
  write('lanes-count', String(current.lanes));
  write('queue-count', interrupted ? unknown : String(current.waiting));
  write('passage-time', interrupted ? unknown : current.passageSeconds + ' s');
  write('entrance-status', interrupted ? unknown : atEntrance ? 'Obstructed' : 'Clear');
  write('map-queue', interrupted ? unknown : Math.min(5, current.waiting) + ' in queue zone');
  write('map-passage', interrupted ? unknown : inPassage ? inPassage + ' in passage' : 'Clear passage');
  write('map-entrance', interrupted ? unknown : atEntrance ? atEntrance + ' at entrance' : 'Clear entrance');
  for (const [id, count] of [['checkout-markers', Math.min(5, current.waiting)], ['passage-markers', inPassage], ['entrance-markers', atEntrance]]) {
    const markers = Array.from({length: interrupted ? 0 : count}, () => document.createElement('i'));
    field(id).replaceChildren(...markers);
  }
  field('map').dataset.state = interrupted ? 'unknown' : inPassage ? 'spill' : 'clear';
  field('map').dataset.second = current.lanes === 2 ? 'open' : 'closed';
  field('observe').disabled = interrupted;
  field('rush').disabled = interrupted;
  field('respond').disabled = interrupted || stage !== 1;
  field('demand').disabled = interrupted;
  ['observe', 'rush', 'respond'].forEach((id, index) => {
    field(id).setAttribute('aria-pressed', String(stage === index));
  });

  let advisory = 'The line fits inside checkout. Monitor the next minute.';
  if (stage === 1) advisory = 'The line reaches the entrance. Check with floor staff before opening a second staffed lane.';
  if (stage === 2) advisory = inPassage
    ? 'Two lanes still leave people in the passage. Keep a floor lead at the approach and review arrivals again.'
    : 'The passage is clear at the end of the minute. Check it again before releasing the second cashier.';
  write('advisory', interrupted ? 'The edge feed is stale. Ask the floor team to check the passage in person.' : advisory);

  let comparison = 'After the rush, compare keeping one lane with opening a staffed second lane at the same arrival rate.';
  if (stage === 2) {
    comparison = 'With ' + demand + ' arrivals in the next minute, one lane ends with ' + one.waiting +
      ' waiting and ' + one.passageSeconds + ' s of passage obstruction. Two lanes end with ' + two.waiting +
      ' waiting and ' + two.passageSeconds + ' s of obstruction. Entrance obstruction lasts ' +
      one.entranceSeconds + ' s with one lane and ' + two.entranceSeconds + ' s with two.';
  }
  write('comparison', interrupted ? 'Comparison paused until a current observation arrives.' : comparison);
  const history = field('history');
  history.replaceChildren();
  for (let index = 0; index <= stage; index++) {
    const item = document.createElement('li');
    const row = windows[index];
    const detail = interrupted && index === stage ? 'Final observation missing.' :
      row.arrivals + ' joined, ' + row.served + ' called to a till, ' + row.waiting + ' waiting.';
    item.textContent = timestamp((index + 1) * 60) + ' · ' + names[index] + '. ' + detail;
    history.append(item);
  }
}

field('observe').addEventListener('click', () => { stage = 0; draw(); });
field('rush').addEventListener('click', () => { stage = 1; draw(); });
field('respond').addEventListener('click', () => { stage = 2; draw(); });
field('link-toggle').addEventListener('click', () => { interrupted = !interrupted; draw(); });
field('demand').addEventListener('input', draw);
draw();
