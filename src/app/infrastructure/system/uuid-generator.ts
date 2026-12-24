import type { IdGenerator } from '../../domain/ports/id-generator';

export class UuidGenerator implements IdGenerator {
  next(): string {
    return crypto.randomUUID();
  }
}
