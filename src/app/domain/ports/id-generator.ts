/** Identifier generator port for deterministic unit tests (implementation plan §2 Step 2). */
export interface IdGenerator {
  next(): string;
}
