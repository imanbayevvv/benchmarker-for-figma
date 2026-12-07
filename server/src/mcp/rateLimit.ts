// A sliding-window limiter: at most `max` requests per `windowMs`, the rest wait in a queue, in order.

export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

const REAL_CLOCK: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export class RateLimiter {
  /** When the recent requests were sent */
  private sent: number[] = [];
  /** The service asked everybody to wait until this time */
  private pausedUntil = 0;
  /** Turns are handed out one by one, so the queue stays in order */
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly max: number,
    private readonly windowMs = 60_000,
    private readonly clock: Clock = REAL_CLOCK,
  ) {}

  /** Resolves when the caller may send one request */
  acquire(): Promise<void> {
    const turn = this.queue.then(() => this.waitForSlot());
    this.queue = turn.catch(() => undefined);
    return turn;
  }

  /** The service said “too often”: nobody sends anything for this long */
  pauseFor(ms: number): void {
    this.pausedUntil = Math.max(this.pausedUntil, this.clock.now() + ms);
  }

  private async waitForSlot(): Promise<void> {
    for (;;) {
      const now = this.clock.now();
      this.sent = this.sent.filter((time) => now - time < this.windowMs);
      const oldest = this.sent[0];
      const windowFull = oldest !== undefined && this.sent.length >= this.max;
      const wait = Math.max(this.pausedUntil - now, windowFull ? oldest + this.windowMs - now : 0);
      if (wait <= 0) {
        this.sent.push(now);
        return;
      }
      await this.clock.sleep(wait);
    }
  }
}
