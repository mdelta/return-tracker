/** Maximizes screen brightness and keeps the screen awake while presenting a drop-off barcode (ADR-0006). */
export interface PresentationMode {
  enter(): Promise<void>;
  exit(): Promise<void>;
}
