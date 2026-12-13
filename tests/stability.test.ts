import { describe, expect, it } from 'vitest';
import { StabilityFilter } from '@shared/stability';

describe('StabilityFilter', () => {
  it('passes a single ON sample through and debounces OFF by default', () => {
    const filter = new StabilityFilter();
    expect(filter.push(true)).toBe(true);
    expect(filter.stable).toBe(true);
    expect(filter.push(false)).toBe(true);
    expect(filter.push(false)).toBe(false);
  });

  it('requires consecutive ON samples when configured', () => {
    const filter = new StabilityFilter(2, 2);
    expect(filter.push(true)).toBe(false);
    expect(filter.push(true)).toBe(true);
    expect(filter.stable).toBe(true);
  });

  it('requires consecutive OFF samples before releasing', () => {
    const filter = new StabilityFilter(1, 2);
    expect(filter.push(true)).toBe(true);
    expect(filter.push(false)).toBe(true);
    expect(filter.push(false)).toBe(false);
    expect(filter.stable).toBe(false);
  });

  it('resets the streak when a sample flips back', () => {
    const filter = new StabilityFilter(2, 2);
    expect(filter.push(true)).toBe(false);
    expect(filter.push(false)).toBe(false);
    expect(filter.push(true)).toBe(false);
    expect(filter.push(true)).toBe(true);
  });

  it('reset returns to a quiet state', () => {
    const filter = new StabilityFilter(1, 1);
    filter.push(true);
    filter.reset();
    expect(filter.stable).toBe(false);
  });
});
