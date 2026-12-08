/**
 * The twin's figure crowd (scene/figures) as it is: begin, write, commit. Two things are added for a page that is
 * not the twin. `place()` keeps a still crowd on the floor without a frame loop of the page's own, and the world
 * remembers where everybody stands so a pinned marker never lands on a person.
 */
import type { Group } from 'three'
import { createFigureCrowd, type FigureCrowd, type FigureCrowdOptions, type FigureInstance } from '../scene/figures'

export type { FigureInstance }

export interface CrowdOptions extends FigureCrowdOptions {
  /** Most figures drawn at once. Default 256. */
  capacity?: number
}

export interface WorldCrowd {
  /** Already in the scene. */
  readonly object: Group
  readonly capacity: number
  /** False until the meshes have loaded. Nothing is drawn before that, and nothing needs to wait for it. */
  readonly ready: boolean
  readonly whenReady: Promise<void>
  /** A moving crowd, every frame from world.onFrame: begin(), write() for each figure, commit(). */
  begin(): void
  write(slot: number, figure: FigureInstance): void
  /** `timeS` is the clock of the standing figures' slow weight shift. Leave it out to use the world's own. */
  commit(timeS?: number): void
  /** A still crowd: hand over the list once. The world draws it every frame until the next place() or begin(). */
  place(figures: readonly FigureInstance[]): void
  /** Takes everybody off the floor. */
  clear(): void
  remove(): void
}

export interface CrowdInternal extends WorldCrowd {
  /** x, z pairs of everybody written this frame. */
  readonly spots: Float32Array
  spotCount: number
  /** Draws the still crowd, if there is one. Returns true when figures are on the floor. */
  tick(clockS: number): boolean
  dispose(): void
}

export function createWorldCrowd(options: CrowdOptions, clock: () => number, wake: () => void, onRemove: (c: CrowdInternal) => void): CrowdInternal {
  const capacity = options.capacity ?? 256
  const inner: FigureCrowd = createFigureCrowd(capacity, options)
  const spots = new Float32Array(capacity * 2)
  let still: readonly FigureInstance[] | null = null
  let lastDrawn = 0

  const crowd: CrowdInternal = {
    object: inner.object,
    capacity,
    get ready() { return inner.ready },
    whenReady: inner.whenReady,
    spots,
    spotCount: 0,
    begin: () => {
      still = null
      crowd.spotCount = 0
      inner.begin()
    },
    write: (slot, figure) => {
      inner.write(slot, figure)
      if (crowd.spotCount < capacity) {
        spots[crowd.spotCount * 2] = figure.x
        spots[crowd.spotCount * 2 + 1] = figure.z
        crowd.spotCount++
      }
    },
    commit: (timeS) => {
      inner.commit(timeS ?? clock())
      lastDrawn = crowd.spotCount
      wake()
    },
    place: (figures) => {
      still = figures
      wake()
    },
    clear: () => {
      still = null
      crowd.spotCount = 0
      inner.begin()
      inner.commit(clock())
      lastDrawn = 0
      wake()
    },
    tick: (clockS) => {
      if (still) {
        crowd.spotCount = 0
        inner.begin()
        for (let i = 0; i < still.length && i < capacity; i++) {
          const figure = still[i]
          inner.write(i, figure)
          spots[i * 2] = figure.x
          spots[i * 2 + 1] = figure.z
          crowd.spotCount++
        }
        inner.commit(clockS)
        lastDrawn = crowd.spotCount
      }
      return inner.ready && lastDrawn > 0
    },
    remove: () => {
      onRemove(crowd)
      crowd.dispose()
    },
    dispose: () => {
      inner.object.removeFromParent()
      inner.dispose()
    },
  }
  // The meshes arrive later: draw a frame when they do.
  void inner.whenReady.then(wake, () => undefined)
  return crowd
}
