import { DOCUMENT } from '@angular/common';
import { type EnvironmentProviders, InjectionToken, inject, makeEnvironmentProviders } from '@angular/core';
import { Camera } from '@capacitor/camera';
import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { BarcodeScanner as MlKitBarcodeScannerPlugin } from '@capacitor-mlkit/barcode-scanning';
import { FilePicker } from '@capawesome/capacitor-file-picker';

import type { AppSettingsStore } from '../domain/ports/app-settings-store';
import type { BarcodeRenderer } from '../domain/ports/barcode-renderer';
import type { BarcodeScanner } from '../domain/ports/barcode-scanner';
import type { CarrierAppearanceStore } from '../domain/ports/carrier-appearance-store';
import type { CarrierStatusProvider } from '../domain/ports/carrier-status-provider';
import type { ExternalLauncher } from '../domain/ports/external-launcher';
import type { ImageProcessor } from '../domain/ports/image-processor';
import type { PhotoSource } from '../domain/ports/photo-source';
import type { PhotoStore } from '../domain/ports/photo-store';
import type { PresentationMode } from '../domain/ports/presentation-mode';
import type { ReturnRepository } from '../domain/ports/return-repository';
import type { ShareIntake } from '../domain/ports/share-intake';
import { BarcodeIntakeService } from '../domain/services/barcode-intake-service';
import { CarrierAppearanceService } from '../domain/services/carrier-appearance-service';
import { CarrierRegistry } from '../domain/services/carrier-registry';
import { PhotoService } from '../domain/services/photo-service';
import { ReturnService } from '../domain/services/return-service';
import { StatusSyncService } from '../domain/services/status-sync-service';

import { BwipBarcodeRenderer } from './barcode/bwip-barcode-renderer';
import { MlKitBarcodeScanner } from './barcode/mlkit-barcode-scanner';
import { CapacitorExternalLauncher } from './browser/capacitor-external-launcher';
import { DhlStatusProvider } from './carriers/dhl-status-provider';
import { type BrightnessPlugin, CapacitorPresentationMode } from './display/capacitor-presentation-mode';
import { CanvasImageProcessor } from './photos/canvas-image-processor';
import { CapacitorPhotoSource } from './photos/capacitor-photo-source';
import { FilesystemPhotoStore } from './photos/filesystem-photo-store';
import { PreferencesAppSettingsStore } from './settings/preferences-app-settings-store';
import { PreferencesCarrierAppearanceStore } from './settings/preferences-carrier-appearance-store';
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
export const PHOTO_STORE = new InjectionToken<PhotoStore>('PhotoStore');
export const CARRIER_IMAGE_STORE = new InjectionToken<PhotoStore>('CarrierImageStore');
export const CARRIER_APPEARANCE_STORE = new InjectionToken<CarrierAppearanceStore>('CarrierAppearanceStore');
export const APP_SETTINGS_STORE = new InjectionToken<AppSettingsStore>('AppSettingsStore');
export const CARRIER_STATUS_PROVIDERS = new InjectionToken<readonly CarrierStatusProvider[]>('CarrierStatusProviders');
export const PHOTO_SOURCE = new InjectionToken<PhotoSource>('PhotoSource');
export const IMAGE_PROCESSOR = new InjectionToken<ImageProcessor>('ImageProcessor');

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
      provide: PHOTO_STORE,
      useFactory: () => new FilesystemPhotoStore(Filesystem),
    },
    {
      provide: CARRIER_IMAGE_STORE,
      useFactory: () => new FilesystemPhotoStore(Filesystem, 'carrier-images'),
    },
    {
      provide: CARRIER_APPEARANCE_STORE,
      useFactory: () => new PreferencesCarrierAppearanceStore(Preferences),
    },
    {
      provide: APP_SETTINGS_STORE,
      useFactory: () => new PreferencesAppSettingsStore(Preferences, Filesystem),
    },
    {
      provide: CARRIER_STATUS_PROVIDERS,
      useFactory: () => [new DhlStatusProvider(inject(APP_SETTINGS_STORE), CapacitorHttp, new SystemClock())],
    },
    {
      provide: StatusSyncService,
      useFactory: () => new StatusSyncService(inject(ReturnService), inject(CARRIER_STATUS_PROVIDERS)),
    },
    {
      provide: PHOTO_SOURCE,
      useFactory: () => new CapacitorPhotoSource(Camera, Filesystem),
    },
    {
      provide: IMAGE_PROCESSOR,
      useFactory: () => new CanvasImageProcessor(inject(DOCUMENT)),
    },
    {
      provide: PhotoService,
      useFactory: () =>
        new PhotoService(
          inject(PHOTO_SOURCE),
          inject(IMAGE_PROCESSOR),
          inject(PHOTO_STORE),
          inject(RETURN_REPOSITORY),
          new UuidGenerator(),
        ),
    },
    {
      provide: ReturnService,
      useFactory: () =>
        new ReturnService(inject(RETURN_REPOSITORY), new SystemClock(), new UuidGenerator(), inject(PHOTO_STORE)),
    },
    {
      provide: CarrierRegistry,
      useFactory: () => new CarrierRegistry(),
    },
    {
      provide: CarrierAppearanceService,
      useFactory: () =>
        new CarrierAppearanceService(
          inject(CarrierRegistry),
          inject(CARRIER_APPEARANCE_STORE),
          inject(CARRIER_IMAGE_STORE),
          inject(PHOTO_SOURCE),
          inject(IMAGE_PROCESSOR),
          new UuidGenerator(),
        ),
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
