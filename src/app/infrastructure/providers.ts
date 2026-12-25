import { type EnvironmentProviders, InjectionToken, inject, makeEnvironmentProviders } from '@angular/core';

import type { ExternalLauncher } from '../domain/ports/external-launcher';
import type { ReturnRepository } from '../domain/ports/return-repository';
import { CarrierRegistry } from '../domain/services/carrier-registry';
import { ReturnService } from '../domain/services/return-service';

import { CapacitorExternalLauncher } from './browser/capacitor-external-launcher';
import { CapacitorSqlDatabase } from './sqlite/capacitor-sql-database';
import { migrate } from './sqlite/migrations';
import { openConnection } from './sqlite/open-connection';
import type { SqlDatabase } from './sqlite/sql-database';
import { SqliteReturnRepository } from './sqlite/sqlite-return-repository';
import { SystemClock } from './system/system-clock';
import { UuidGenerator } from './system/uuid-generator';

export const SQL_DATABASE = new InjectionToken<SqlDatabase>('SqlDatabase');
export const RETURN_REPOSITORY = new InjectionToken<ReturnRepository>('ReturnRepository');
export const EXTERNAL_LAUNCHER = new InjectionToken<ExternalLauncher>('ExternalLauncher');

/** Composition root wiring SQLite storage, carrier registry, and `ReturnService` (arc42 §5.2, ADR-0003, ADR-0004). */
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
    {
      provide: CarrierRegistry,
      useFactory: () => new CarrierRegistry(),
    },
    {
      provide: EXTERNAL_LAUNCHER,
      useFactory: () => new CapacitorExternalLauncher(),
    },
  ]);
}
