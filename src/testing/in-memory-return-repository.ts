import type { ReturnItem } from '../app/domain/model/return-item';
import type { ReturnRepository } from '../app/domain/ports/return-repository';

/** In-memory `ReturnRepository` fake for fast domain and UI unit tests. */
export class InMemoryReturnRepository implements ReturnRepository {
  private readonly items = new Map<string, ReturnItem>();

  constructor(initial: readonly ReturnItem[] = []) {
    for (const item of initial) {
      this.items.set(item.id, structuredClone(item));
    }
  }

  async list(): Promise<ReturnItem[]> {
    return [...this.items.values()].map((item) => structuredClone(item));
  }

  async get(id: string): Promise<ReturnItem | undefined> {
    const found = this.items.get(id);
    return found ? structuredClone(found) : undefined;
  }

  async save(item: ReturnItem): Promise<void> {
    this.items.set(item.id, structuredClone(item));
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id);
  }
}
