/** Background thread for the many-seed comparison: takes a list of seeds, posts each seed's two arms as it finishes. */
import { metricsForSeed } from '../sim'

self.onmessage = (event: MessageEvent<number[]>): void => {
  for (const seed of event.data) self.postMessage(metricsForSeed(seed))
}
