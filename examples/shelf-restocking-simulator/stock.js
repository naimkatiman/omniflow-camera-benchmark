// Classic browser script: shelf restocking simulation.
// Exposes simulateStock(demand, threshold) as a top-level function on window.
// demand: array of hourly demand values; threshold: reorder point.
// Returns an array of hourly result objects.
function simulateStock(demand, threshold) {
  let onHand = 12;       // starting shelf stock
  let pending = null;    // arrival hour of the outstanding order, or null
  const result = [];
  for (let i = 0; i < demand.length; i++) {
    let received = 0;
    // Receive any order due at the start of this hour.
    if (pending !== null && pending === i) {
      received = 10;
      onHand += received;
      pending = null;
    }
    // Sell what we can; lose unmet demand.
    const sold = Math.min(onHand, demand[i]);
    onHand -= sold;
    const lost = demand[i] - sold;
    // Reorder if at/below threshold and no pending order.
    let ordered = 0;
    if (onHand <= threshold && pending === null) {
      ordered = 10;
      pending = i + 2;   // arrive at start of hour i + 2
    }
    result.push({ onHand, sold, lost, received, ordered });
  }
  return result;
}
if (typeof window !== 'undefined') window.simulateStock = simulateStock;
