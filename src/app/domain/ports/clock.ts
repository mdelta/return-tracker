/** Time source port for deterministic unit tests (implementation plan §2 Step 2). */
export interface Clock {
  now(): string;
}
