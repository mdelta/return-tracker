export type PhotoSourceKind = 'camera' | 'gallery';

/** Obtains raw image bytes from the system camera, photo picker, or a local file/content URI (F-11, ADR-0003). */
export interface PhotoSource {
  /** Opens the system camera app or photo picker; resolves to `undefined` on cancel. */
  pick(source: PhotoSourceKind): Promise<Uint8Array | undefined>;
  /** Reads raw image bytes from a local file path or `file://` / `content://` URI (e.g. from Share or image import). */
  readUri(uri: string): Promise<Uint8Array | undefined>;
}
