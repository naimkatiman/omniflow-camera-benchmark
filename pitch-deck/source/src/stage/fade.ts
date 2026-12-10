// A value that eases toward a goal, the way the product's live layers do (exponential damping), and says when it has
// arrived so isSettled() can be honest about fades.

export class Fade {
  value: number
  goal: number

  constructor(value = 0, private readonly rate = 7) {
    this.value = value
    this.goal = value
  }

  set(goal: number, immediate: boolean): void {
    this.goal = goal
    if (immediate) this.value = goal
  }

  /** Returns true while it is still moving. */
  step(dt: number): boolean {
    if (this.value === this.goal) return false
    const next = this.goal + (this.value - this.goal) * Math.exp(-this.rate * dt)
    this.value = Math.abs(next - this.goal) < 0.002 ? this.goal : next
    return true
  }

  get settled(): boolean {
    return this.value === this.goal
  }
}
