import { describe, expect, test } from '@jest/globals';

import {
  bottleTotalMl,
  clampLastFeedTime,
  defaultUnit,
  describeFeed,
  formatAmount,
  fromMl,
  nextSide,
  toMl,
  type Feed,
  feedsToday,
  formatAgo,
  formatClock,
  formatDateTime,
  formatGap,
  otherSide,
} from '../feeds';

const MIN = 60_000;

function feed(startedAt: number, side: Feed['side'] = 'left'): Feed {
  return {
    id: String(startedAt),
    babyId: 'b',
    kind: 'breast',
    side,
    amountMl: null,
    milk: null,
    startedAt,
    endedAt: null,
    createdAt: startedAt,
    updatedAt: startedAt,
    deletedAt: null,
  };
}

test('otherSide', () => {
  expect(otherSide('left')).toBe('right');
  expect(otherSide('right')).toBe('left');
});

test('formatClock / formatDateTime', () => {
  expect(formatClock(new Date(2026, 9, 31, 23, 0).getTime())).toBe('11:00pm');
  expect(formatClock(new Date(2026, 9, 31, 0, 5).getTime())).toBe('12:05am');
  expect(formatClock(new Date(2026, 9, 31, 12, 30).getTime())).toBe('12:30pm');
  expect(formatDateTime(new Date(2026, 9, 31, 9, 7).getTime())).toBe('10/31 9:07am');
});

test('formatAgo', () => {
  const now = new Date(2026, 0, 2, 12, 0).getTime();
  expect(formatAgo(now - 30_000, now)).toBe('just now');
  expect(formatAgo(now - 12 * MIN, now)).toBe('12m ago');
  expect(formatAgo(now - 120 * MIN, now)).toBe('2h ago');
  expect(formatAgo(now - 125 * MIN, now)).toBe('2h 5m ago');
  expect(formatAgo(now - 27 * 60 * MIN, now)).toBe('1d 3h ago');
});

test('formatGap', () => {
  expect(formatGap(135 * MIN, 0)).toBe('+2h 15m');
  expect(formatGap(45 * MIN, 0)).toBe('+45m');
});

test('feedsToday counts midnight to now', () => {
  const now = new Date(2026, 0, 2, 9, 0).getTime();
  const lastNight = new Date(2026, 0, 1, 23, 59).getTime();
  const midnight = new Date(2026, 0, 2, 0, 0).getTime();
  const morning = new Date(2026, 0, 2, 6, 0).getTime();
  const result = feedsToday([feed(lastNight), feed(midnight), feed(morning)], now);
  expect(result.map((f) => f.startedAt)).toEqual([midnight, morning]);
});

describe('clampLastFeedTime', () => {
  const now = 1_000 * MIN;
  test('cannot go into the future', () => {
    expect(clampLastFeedTime(now + 5 * MIN, null, now)).toBe(now);
  });
  test('stays at least a minute after the previous feed', () => {
    expect(clampLastFeedTime(500 * MIN, 600 * MIN, now)).toBe(601 * MIN);
  });
  test('passes through valid times', () => {
    expect(clampLastFeedTime(900 * MIN, 600 * MIN, now)).toBe(900 * MIN);
  });
});

describe('bottles', () => {
  test('nextSide follows the last breast feed', () => {
    expect(nextSide({ side: 'left' })).toBe('right');
    expect(nextSide(undefined)).toBeNull();
  });

  test('defaultUnit by region', () => {
    expect(defaultUnit('en-US')).toBe('oz');
    expect(defaultUnit('en-GB')).toBe('ml');
    expect(defaultUnit('es-419')).toBe('ml');
    expect(defaultUnit('zh-Hant-TW')).toBe('ml');
    expect(defaultUnit('en')).toBe('ml');
  });

  test('ml / oz conversion rounds for display', () => {
    expect(fromMl(toMl(4, 'oz'), 'oz')).toBe(4);
    expect(fromMl(100, 'oz')).toBe(3.5);
    expect(fromMl(119.6, 'ml')).toBe(120);
    expect(formatAmount(toMl(3.5, 'oz'), 'oz')).toBe('3.5 oz');
  });

  test('describeFeed', () => {
    expect(describeFeed({ kind: 'breast', side: 'left', amountMl: null, milk: null }, 'ml')).toBe('left side');
    expect(describeFeed({ kind: 'bottle', side: null, amountMl: 120, milk: 'formula' }, 'ml')).toBe('bottle · 120 ml formula');
    expect(describeFeed({ kind: 'bottle', side: null, amountMl: null, milk: 'breast_milk' }, 'ml')).toBe('bottle · breast milk');
    expect(describeFeed({ kind: 'bottle', side: null, amountMl: null, milk: null }, 'oz')).toBe('bottle');
  });

  test('bottleTotalMl ignores breast feeds', () => {
    expect(
      bottleTotalMl([
        { kind: 'bottle', amountMl: 90 },
        { kind: 'breast', amountMl: null },
        { kind: 'bottle', amountMl: 120 },
      ]),
    ).toBe(210);
  });
});
