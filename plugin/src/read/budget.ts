// Time budget for reading the canvas: long reads go in portions, give Figma time to breathe
// and stop when the time is up or a newer read has started.

/** A newer read has started (the selection changed): this one stops */
export class StaleRead extends Error {
  constructor() {
    super("A newer read has started");
    this.name = "StaleRead";
  }
}

/** Work this long, then let Figma redraw and handle clicks */
const PORTION_MS = 30;

export class Budget {
  private readonly deadline: number;
  private lastBreath = Date.now();

  constructor(
    ms: number,
    private readonly isStale: () => boolean = () => false,
  ) {
    this.deadline = Date.now() + ms;
  }

  /**
   * Call between portions of work. Yields to Figma when a portion is done;
   * throws StaleRead if a newer read has started. false — the time is up.
   */
  async next(): Promise<boolean> {
    if (Date.now() - this.lastBreath >= PORTION_MS) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      this.lastBreath = Date.now();
    }
    if (this.isStale()) throw new StaleRead();
    return Date.now() <= this.deadline;
  }
}
