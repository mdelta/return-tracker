import { type EnvironmentProviders, InjectionToken, inject, makeEnvironmentProviders } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { BarcodeScanner as MlKitBarcodeScannerPlugin } from '@capacitor-mlkit/barcode-scanning';
import { FilePicker } from '@capawesome/capacitor-file-picker';

import type { BarcodeRenderer } from '../domain/ports/barcode-renderer';
import type { BarcodeScanner } from '../domain/ports/barcode-scanner';
import type { ExternalLauncher } from '../domain/ports/external-launcher';
import type { PresentationMode } from '../domain/ports/presentation-mode';
import type { ReturnRepository } from '../domain/ports/return-repository';
import type { ShareIntake } from '../domain/ports/share-intake';
import { BarcodeIntakeService } from '../domain/services/barcode-intake-service';
import { CarrierRegistry } from '../domain/services/carrier-registry';
import { ReturnService } from '../domain/services/return-service';

import { BwipBarcodeRenderer } from './barcode/bwip-barcode-renderer';
import { MlKitBarcodeScanner } from './barcode/mlkit-barcode-scanner';
import { CapacitorExternalLauncher } from './browser/capacitor-external-launcher';
import { type BrightnessPlugin, CapacitorPresentationMode } from './display/capacitor-presentation-mode';
import { CapacitorShareIntake, type ShareIntentPlugin } from './share/capacitor-share-intake';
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
export const BARCODE_RENDERER = new InjectionToken<BarcodeRenderer>('BarcodeRenderer');
export const PRESENTATION_MODE = new InjectionToken<PresentationMode>('PresentationMode');
export const BARCODE_SCANNER = new InjectionToken<BarcodeScanner>('BarcodeScanner');
export const SHARE_INTAKE = new InjectionToken<ShareIntake>('ShareIntake');

const Brightness = registerPlugin<BrightnessPlugin>('Brightness');
const ShareIntent = registerPlugin<ShareIntentPlugin>('ShareIntent');

/** Composition root wiring SQLite storage, carriers, barcode scanning/rendering, share intake, and presentation mode. */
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
      provide: BarcodeIntakeService,
      useFactory: () => new BarcodeIntakeService(inject(CarrierRegistry)),
    },
    {
      provide: EXTERNAL_LAUNCHER,
      useFactory: () => new CapacitorExternalLauncher(),
    },
    {
      provide: BARCODE_RENDERER,
      useFactory: () => new BwipBarcodeRenderer(),
    },
    {
      provide: PRESENTATION_MODE,
      useFactory: () => new CapacitorPresentationMode(Brightness, KeepAwake),
    },
    {
      provide: BARCODE_SCANNER,
      useFactory: () => new MlKitBarcodeScanner(MlKitBarcodeScannerPlugin, FilePicker, Capacitor.isNativePlatform()),
    },
    {
      provide: SHARE_INTAKE,
      useFactory: () => new CapacitorShareIntake(ShareIntent, Capacitor.isNativePlatform()),
    },
  ]);
}
