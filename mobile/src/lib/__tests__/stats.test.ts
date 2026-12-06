import { describe, expect, test } from '@jest/globals';

import { computeStats, daysBefore, dayLabel, formatDuration, groupByDay, niceScale } from '../stats';

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m).getTime();
const NOW = at(6, 12);
const H = 3_600_000;

const breast = (ts: number, side: 'left' | 'right') => ({ kind: 'breast' as const, side, amountMl: null, startedAt: ts });
const bottle = (ts: number, amountMl: number | null) => ({ kind: 'bottle' as const, side: null, amountMl, startedAt: ts });

test('daysBefore steps calendar days', () => {
  expect(daysBefore(NOW, 0)).toBe(at(6, 0));
  expect(daysBefore(NOW, 6)).toBe(at(0, 0)); // Nov 30
});

test('groupByDay: newest day first, newest feed first', () => {
  const groups = groupByDay([breast(at(5, 9), 'left'), breast(at(6, 1), 'right'), breast(at(6, 8), 'left')]);
  expect(groups.map((g) => g.dayStart)).toEqual([at(6, 0), at(5, 0)]);
  expect(groups[0].feeds.map((f) => f.startedAt)).toEqual([at(6, 8), at(6, 1)]);
});

test('dayLabel', () => {
  expect(dayLabel(at(6, 0), NOW)).toBe('Today');
  expect(dayLabel(at(5, 0), NOW)).toBe('Yesterday');
  expect(dayLabel(at(1, 0), NOW)).toMatch(/1/);
});

describe('computeStats', () => {
  const feeds = [
    breast(at(5, 0), 'left'), // yesterday
    breast(at(5, 3), 'right'),
    bottle(at(5, 6), 120),
    breast(at(6, 1), 'left'), // today
    bottle(at(6, 4), 90),
    breast(at(1, 9), 'left'), // outside a 3-day range
  ];

  test('per-day counts over the range, oldest first', () => {
    const s = computeStats(feeds, 3, NOW);
    expect(s.days.map((d) => [d.breast, d.bottle, d.bottleMl])).toEqual([
      [0, 0, 0],
      [2, 1, 120],
      [1, 1, 90],
    ]);
    expect(s.totalFeeds).toBe(5);
  });

  test('averages ignore empty days; balance counts breast sides', () => {
    const s = computeStats(feeds, 3, NOW);
    expect(s.avgFeedsPerDay).toBe(2.5);
    expect(s.left).toBe(2);
    expect(s.right).toBe(1);
    expect(s.avgBottleMlPerDay).toBe(105);
  });

  test('typical gap is the median', () => {
    // gaps: 3h, 3h, 19h (overnight), 3h → median 3h
    expect(computeStats(feeds, 3, NOW).typicalGapMs).toBe(3 * H);
  });

  test('empty range', () => {
    const s = computeStats([], 7, NOW);
    expect(s.days).toHaveLength(7);
    expect(s.avgFeedsPerDay).toBeNull();
    expect(s.typicalGapMs).toBeNull();
    expect(s.avgBottleMlPerDay).toBeNull();
  });
});

test('formatDuration', () => {
  expect(formatDuration(165 * 60_000)).toBe('2h 45m');
  expect(formatDuration(50 * 60_000)).toBe('50m');
  expect(formatDuration(2 * H)).toBe('2h');
});

test('niceScale', () => {
  expect(niceScale(9)).toEqual({ max: 10, ticks: [0, 5, 10] });
  expect(niceScale(7, 4)).toEqual({ max: 8, ticks: [0, 2, 4, 6, 8] });
  expect(niceScale(430)).toEqual({ max: 600, ticks: [0, 200, 400, 600] });
  expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] });
});
