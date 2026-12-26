export type SharedPayload = { kind: 'image'; path: string; mimeType?: string } | { kind: 'text'; text: string };

/** Receives Android ACTION_SEND Share intents (F-04, ADR-0005). */
export interface ShareIntake {
  /** Returns and clears any Share intent that launched the app before listeners attached. */
  consumePending(): Promise<SharedPayload | undefined>;
  /** Subscribes to subsequent Share intents arriving while the app is running. Returns an unsubscribe function. */
  subscribe(listener: (payload: SharedPayload) => void): () => void;
}
