import type {
  BarcodeType,
  Photo,
  PhotoRole,
  ReturnItem,
  ReturnStatus,
  StatusSource,
} from '../../domain/model/return-item';
import type { ReturnRepository } from '../../domain/ports/return-repository';

import type { SqlDatabase } from './sql-database';

interface ReturnItemRow {
  id: string;
  tracking_code: string;
  barcode_value: string | null;
  barcode_type: string | null;
  carrier_id: string;
  shop_name: string;
  description: string | null;
  status: string;
  status_source: string;
  carrier_status_text: string | null;
  last_checked_at: string | null;
  refund_amount: number | null;
  currency: string;
  return_deadline: string | null;
  tracking_url_override: string | null;
  archived: number;
  created_at: string;
  updated_at: string;
}

interface PhotoRow {
  id: string;
  return_item_id: string;
  role: string;
  position: number;
}

/** SQLite implementation of `ReturnRepository` (ADR-0003, ADR-0006). */
export class SqliteReturnRepository implements ReturnRepository {
  constructor(private readonly db: SqlDatabase) {}

  async list(): Promise<ReturnItem[]> {
    const [rows, photoRows] = await Promise.all([
      this.db.query<ReturnItemRow>('SELECT * FROM return_item ORDER BY updated_at DESC, id ASC'),
      this.db.query<PhotoRow>('SELECT * FROM photo ORDER BY position ASC, id ASC'),
    ]);
    const photosByReturn = groupPhotos(photoRows);
    return rows.map((row) => mapReturnItem(row, photosByReturn.get(row.id) ?? []));
  }

  async get(id: string): Promise<ReturnItem | undefined> {
    const rows = await this.db.query<ReturnItemRow>('SELECT * FROM return_item WHERE id = ?', [id]);
    if (rows.length === 0) {
      return undefined;
    }
    const photoRows = await this.db.query<PhotoRow>(
      'SELECT * FROM photo WHERE return_item_id = ? ORDER BY position ASC, id ASC',
      [id],
    );
    return mapReturnItem(rows[0], photoRows.map(mapPhoto));
  }

  async save(item: ReturnItem): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.run(
        `INSERT INTO return_item (
          id, tracking_code, barcode_value, barcode_type, carrier_id, shop_name,
          description, status, status_source, carrier_status_text, last_checked_at,
          refund_amount, currency, return_deadline, tracking_url_override,
          archived, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          tracking_code = excluded.tracking_code,
          barcode_value = excluded.barcode_value,
          barcode_type = excluded.barcode_type,
          carrier_id = excluded.carrier_id,
          shop_name = excluded.shop_name,
          description = excluded.description,
          status = excluded.status,
          status_source = excluded.status_source,
          carrier_status_text = excluded.carrier_status_text,
          last_checked_at = excluded.last_checked_at,
          refund_amount = excluded.refund_amount,
          currency = excluded.currency,
          return_deadline = excluded.return_deadline,
          tracking_url_override = excluded.tracking_url_override,
          archived = excluded.archived,
          created_at = excluded.created_at,
          updated_at = excluded.updated_at`,
        [
          item.id,
          item.trackingCode,
          item.barcodeValue ?? null,
          item.barcodeType ?? null,
          item.carrierId,
          item.shopName,
          item.description ?? null,
          item.status,
          item.statusSource,
          item.carrierStatusText ?? null,
          item.lastCheckedAt ?? null,
          item.refundAmount ?? null,
          item.currency,
          item.returnDeadline ?? null,
          item.trackingUrlOverride ?? null,
          item.archived ? 1 : 0,
          item.createdAt,
          item.updatedAt,
        ],
      );

      await tx.run('DELETE FROM photo WHERE return_item_id = ?', [item.id]);
      for (const photo of item.photos) {
        await tx.run('INSERT INTO photo (id, return_item_id, role, position) VALUES (?, ?, ?, ?)', [
          photo.id,
          item.id,
          photo.role,
          photo.position,
        ]);
      }
    });
  }

  async delete(id: string): Promise<void> {
    await this.db.run('DELETE FROM return_item WHERE id = ?', [id]);
  }
}

function groupPhotos(rows: readonly PhotoRow[]): Map<string, Photo[]> {
  const byReturn = new Map<string, Photo[]>();
  for (const row of rows) {
    const list = byReturn.get(row.return_item_id) ?? [];
    list.push(mapPhoto(row));
    byReturn.set(row.return_item_id, list);
  }
  return byReturn;
}

function mapPhoto(row: PhotoRow): Photo {
  return {
    id: row.id,
    returnItemId: row.return_item_id,
    role: row.role as PhotoRole,
    position: row.position,
  };
}

function mapReturnItem(row: ReturnItemRow, photos: readonly Photo[]): ReturnItem {
  return {
    id: row.id,
    trackingCode: row.tracking_code,
    barcodeValue: row.barcode_value ?? undefined,
    barcodeType: (row.barcode_type as BarcodeType | null) ?? undefined,
    carrierId: row.carrier_id,
    shopName: row.shop_name,
    description: row.description ?? undefined,
    status: row.status as ReturnStatus,
    statusSource: row.status_source as StatusSource,
    carrierStatusText: row.carrier_status_text ?? undefined,
    lastCheckedAt: row.last_checked_at ?? undefined,
    refundAmount: row.refund_amount ?? undefined,
    currency: row.currency,
    returnDeadline: row.return_deadline ?? undefined,
    trackingUrlOverride: row.tracking_url_override ?? undefined,
    archived: row.archived === 1,
    photos,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
