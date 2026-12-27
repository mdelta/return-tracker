/** Sandbox binary store for resized JPEG return photos (`photos/<id>.jpg`, ADR-0003). */
export interface PhotoStore {
  write(id: string, data: Uint8Array): Promise<void>;
  read(id: string): Promise<Uint8Array | undefined>;
  delete(id: string): Promise<void>;
  list(): Promise<string[]>;
}
