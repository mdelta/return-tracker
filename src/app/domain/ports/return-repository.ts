import type { ReturnItem } from '../model/return-item';

/** Persistence port for package return items (ADR-0003). */
export interface ReturnRepository {
  list(): Promise<ReturnItem[]>;
  get(id: string): Promise<ReturnItem | undefined>;
  save(item: ReturnItem): Promise<void>;
  delete(id: string): Promise<void>;
}
