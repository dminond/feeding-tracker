import { describe, expect, test } from '@jest/globals';

import {
  clampLastFeedTime,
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
    side,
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
