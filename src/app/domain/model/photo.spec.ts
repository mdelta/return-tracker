import { fitWithin } from './photo';

describe('fitWithin', () => {
  it('keeps dimensions unchanged when already within maxEdge', () => {
    expect(fitWithin({ width: 1200, height: 800 }, 1600)).toEqual({ width: 1200, height: 800 });
    expect(fitWithin({ width: 1600, height: 1600 }, 1600)).toEqual({ width: 1600, height: 1600 });
  });

  it('scales landscape and portrait photos proportionally so the longer edge equals maxEdge', () => {
    expect(fitWithin({ width: 3200, height: 1600 }, 1600)).toEqual({ width: 1600, height: 800 });
    expect(fitWithin({ width: 1500, height: 3000 }, 1600)).toEqual({ width: 800, height: 1600 });
  });

  it('never produces a zero dimension for extreme aspect ratios', () => {
    expect(fitWithin({ width: 10000, height: 2 }, 1600)).toEqual({ width: 1600, height: 1 });
  });
});
