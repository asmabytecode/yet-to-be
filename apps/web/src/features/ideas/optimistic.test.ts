import { describe, expect, it } from 'vitest';
import { withInterest } from './optimistic';

describe('withInterest', () => {
  const idea = { id: 'a', interestCount: 2 };
  const other = { id: 'b', interestCount: 5 };

  it('рахує в стрічці, списку та на сторінці ідеї', () => {
    expect(withInterest({ pages: [{ items: [idea, other] }] }, 'a', true)).toEqual({
      pages: [{ items: [{ id: 'a', interestCount: 3 }, other] }],
    });
    expect(withInterest([idea], 'a', false)).toEqual([{ id: 'a', interestCount: 1 }]);
    expect(withInterest(idea, 'a', true)).toEqual({ id: 'a', interestCount: 3 });
  });

  it('перемикає особистий стан і не чіпає інші дані', () => {
    expect(withInterest({ interestedIdeaIds: [] }, 'a', true)).toEqual({
      interestedIdeaIds: ['a'],
    });
    expect(withInterest({ interestedIdeaIds: ['a', 'b'] }, 'a', false)).toEqual({
      interestedIdeaIds: ['b'],
    });
    expect(withInterest(undefined, 'a', true)).toBeUndefined();
    expect(withInterest({ ideas: 1 }, 'a', true)).toEqual({ ideas: 1 });
  });
});
