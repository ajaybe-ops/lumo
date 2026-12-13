/**
 * Pure "debounce" gate for detector polling.
 *
 * A detector that flips on a single noisy sample would make the screen wake
 * (and the tray flicker) for no reason, so every detector routes raw poll
 * results through this filter.
 */
export class StabilityFilter {
  private current = false;
  private streak = 0;

  constructor(
    private readonly onSamples: number = 1,
    private readonly offSamples: number = 2,
  ) {}

  /** Feed a raw sample; returns the (possibly unchanged) stable value. */
  push(value: boolean): boolean {
    if (value === this.current) {
      this.streak = 0;
      return this.current;
    }
    this.streak += 1;
    const needed = value ? this.onSamples : this.offSamples;
    if (this.streak >= needed) {
      this.current = value;
      this.streak = 0;
    }
    return this.current;
  }

  get stable(): boolean {
    return this.current;
  }

  reset(): void {
    this.current = false;
    this.streak = 0;
  }
}
