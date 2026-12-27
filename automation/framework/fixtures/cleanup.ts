/**
 * Everything a test creates is registered here and removed in teardown,
 * last created first, even when the test failed. A failed cleanup step is
 * reported (it may have left data behind), never swallowed.
 */
export class CleanupRegistry {
  private readonly steps: Array<{ label: string; run: () => Promise<unknown> }> = [];

  add(label: string, run: () => Promise<unknown>): void {
    this.steps.push({ label, run });
  }

  get size(): number {
    return this.steps.length;
  }

  async runAll(): Promise<string[]> {
    const failures: string[] = [];
    while (this.steps.length > 0) {
      const step = this.steps.pop();
      if (!step) break;
      try {
        await step.run();
      } catch (error) {
        failures.push(`${step.label}: ${(error as Error).message}`);
      }
    }
    return failures;
  }
}
