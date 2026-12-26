/** A value that glides to its target and stops there without bouncing. */
export class Spring {
  target: number;
  private velocity = 0;

  constructor(
    public value: number,
    /** Higher is faster. */
    private readonly pace = 9,
  ) {
    this.target = value;
  }

  jump() {
    this.value = this.target;
    this.velocity = 0;
  }

  /** Returns whether it still moves. */
  step(seconds: number) {
    const distance = this.value - this.target;
    if (Math.abs(distance) + Math.abs(this.velocity) < 1e-4) {
      this.jump();
      return false;
    }
    const drift = (this.velocity + this.pace * distance) * seconds;
    const decay = Math.exp(-this.pace * seconds);
    this.velocity = (this.velocity - this.pace * drift) * decay;
    this.value = this.target + (distance + drift) * decay;
    return true;
  }
}
