import { type EnvironmentProviders, InjectionToken, inject, makeEnvironmentProviders } from '@angular/core';

import type { ReturnRepository } from '../domain/ports/return-repository';
import { ReturnService } from '../domain/services/return-service';

import { CapacitorSqlDatabase } from './sqlite/capacitor-sql-database';
import { migrate } from './sqlite/migrations';
import { openConnection } from './sqlite/open-connection';
import type { SqlDatabase } from './sqlite/sql-database';
import { SqliteReturnRepository } from './sqlite/sqlite-return-repository';
import { SystemClock } from './system/system-clock';
import { UuidGenerator } from './system/uuid-generator';

export const SQL_DATABASE = new InjectionToken<SqlDatabase>('SqlDatabase');
export const RETURN_REPOSITORY = new InjectionToken<ReturnRepository>('ReturnRepository');

/** Composition root wiring SQLite storage and `ReturnService` (arc42 §5.2, ADR-0003). */
export function provideReturnStorage(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: SQL_DATABASE,
      useFactory: () => new CapacitorSqlDatabase(openConnection, migrate),
    },
    {
      provide: RETURN_REPOSITORY,
      useFactory: () => new SqliteReturnRepository(inject(SQL_DATABASE)),
    },
    {
      provide: ReturnService,
      useFactory: () => new ReturnService(inject(RETURN_REPOSITORY), new SystemClock(), new UuidGenerator()),
    },
  ]);
}
