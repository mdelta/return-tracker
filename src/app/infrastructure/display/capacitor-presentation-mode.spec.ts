import { CapacitorPresentationMode } from './capacitor-presentation-mode';

describe('CapacitorPresentationMode', () => {
  it('sets max brightness and keep-awake on enter, and restores on exit', async () => {
    const brightness = { setBrightness: vi.fn().mockResolvedValue(undefined) };
    const keepAwake = {
      keepAwake: vi.fn().mockResolvedValue(undefined),
      allowSleep: vi.fn().mockResolvedValue(undefined),
    };
    const mode = new CapacitorPresentationMode(brightness, keepAwake);

    await mode.enter();
    await mode.enter();
    expect(brightness.setBrightness).toHaveBeenCalledTimes(1);
    expect(brightness.setBrightness).toHaveBeenCalledWith({ brightness: 1 });
    expect(keepAwake.keepAwake).toHaveBeenCalledTimes(1);

    await mode.exit();
    expect(keepAwake.allowSleep).not.toHaveBeenCalled();

    await mode.exit();
    expect(brightness.setBrightness).toHaveBeenLastCalledWith({ brightness: -1 });
    expect(keepAwake.allowSleep).toHaveBeenCalledTimes(1);
  });

  it('ignores plugin failures on unsupported platforms', async () => {
    const brightness = { setBrightness: vi.fn().mockRejectedValue(new Error('not implemented')) };
    const keepAwake = {
      keepAwake: vi.fn().mockRejectedValue(new Error('not implemented')),
      allowSleep: vi.fn().mockRejectedValue(new Error('not implemented')),
    };
    const mode = new CapacitorPresentationMode(brightness, keepAwake);

    await expect(mode.enter()).resolves.toBeUndefined();
    await expect(mode.exit()).resolves.toBeUndefined();
  });
});
