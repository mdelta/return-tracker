import type { PluginListenerHandle } from '@capacitor/core';

import type { SharedPayload } from '../../domain/ports/share-intake';

import { CapacitorShareIntake, type ShareIntentPlugin } from './capacitor-share-intake';

describe('CapacitorShareIntake', () => {
  it('returns undefined and no-ops when unavailable on web', async () => {
    const plugin: ShareIntentPlugin = {
      consumePending: vi.fn(),
      addListener: vi.fn(),
    };
    const intake = new CapacitorShareIntake(plugin, false);

    await expect(intake.consumePending()).resolves.toBeUndefined();
    const unsubscribe = intake.subscribe(() => undefined);
    unsubscribe();
    expect(plugin.consumePending).not.toHaveBeenCalled();
    expect(plugin.addListener).not.toHaveBeenCalled();
  });

  it('forwards pending payloads and live shareReceived events on native', async () => {
    const remove = vi.fn().mockResolvedValue(undefined);
    let capturedListener: ((payload: SharedPayload) => void) | undefined;
    const plugin: ShareIntentPlugin = {
      consumePending: vi.fn().mockResolvedValue({ payload: { kind: 'text', text: '00340434161094042557' } }),
      addListener: vi.fn().mockImplementation((_event, listener: (payload: SharedPayload) => void) => {
        capturedListener = listener;
        return Promise.resolve({ remove } as PluginListenerHandle);
      }),
    };
    const intake = new CapacitorShareIntake(plugin, true);

    await expect(intake.consumePending()).resolves.toEqual({ kind: 'text', text: '00340434161094042557' });

    const received: SharedPayload[] = [];
    const unsubscribe = intake.subscribe((p) => received.push(p));
    await Promise.resolve();
    capturedListener?.({ kind: 'image', path: '/cache/share.img', mimeType: 'image/png' });
    expect(received).toEqual([{ kind: 'image', path: '/cache/share.img', mimeType: 'image/png' }]);

    unsubscribe();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
