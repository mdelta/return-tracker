import type { PluginListenerHandle } from '@capacitor/core';

import type { ShareIntake, SharedPayload } from '../../domain/ports/share-intake';

export interface ShareIntentPlugin {
  consumePending(): Promise<{ payload?: SharedPayload }>;
  addListener(
    eventName: 'shareReceived',
    listenerFunc: (payload: SharedPayload) => void,
  ): Promise<PluginListenerHandle>;
}

/** Capacitor adapter for Android ACTION_SEND Share intents via `ShareIntentPlugin` (F-04, ADR-0005). */
export class CapacitorShareIntake implements ShareIntake {
  constructor(
    private readonly plugin: ShareIntentPlugin,
    private readonly available: boolean,
  ) {}

  async consumePending(): Promise<SharedPayload | undefined> {
    if (!this.available) {
      return undefined;
    }
    const { payload } = await this.plugin.consumePending();
    return payload;
  }

  subscribe(listener: (payload: SharedPayload) => void): () => void {
    if (!this.available) {
      return () => undefined;
    }
    let disposed = false;
    let handle: PluginListenerHandle | undefined;
    void this.plugin.addListener('shareReceived', listener).then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        handle = h;
      }
    });
    return () => {
      disposed = true;
      void handle?.remove();
    };
  }
}
