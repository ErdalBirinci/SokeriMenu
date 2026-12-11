import { describe, expect, it } from 'vitest';
import type { OutcomeRecord } from '../../types';
import { dishKey, summariseOutcomes } from './outcomes';

function record(direction: OutcomeRecord['direction'], index: number): OutcomeRecord {
  return {
    id: `o${index}`,
    dishKey: 'iskender',
    dishName: 'İskender',
    direction,
    note: '',
    createdAt: `2026-12-1${index}T12:00:00.000Z`,
  };
}

describe('dishKey', () => {
  it('matches a Turkish dish name across casing and punctuation', () => {
    expect(dishKey('İskender Kebap')).toBe('iskender-kebap');
    expect(dishKey('iskender  kebap!')).toBe('iskender-kebap');
    expect(dishKey('Çiğ Köfte')).toBe('cig-kofte');
  });

  it('returns an empty key for a name with no usable letters', () => {
    expect(dishKey('—')).toBe('');
  });
});

describe('summariseOutcomes', () => {
  it('shows nothing below three notes', () => {
    expect(summariseOutcomes([record('more', 1), record('about', 2)])).toBeNull();
  });

  it('counts each direction with the whole sample size', () => {
    const summary = summariseOutcomes([
      record('more', 1),
      record('more', 2),
      record('less', 3),
      record('about', 4),
    ]);
    expect(summary).toEqual({ count: 4, more: 2, about: 1, less: 1 });
  });
});
