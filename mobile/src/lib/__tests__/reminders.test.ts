import { describe, expect, test } from '@jest/globals';

import { DEFAULT_REMINDER, intervalLabel, isQuietTime, reminderContent, reminderTime } from '../reminders';

const at = (h: number, m = 0) => new Date(2026, 11, 6, h, m).getTime();
const on = { ...DEFAULT_REMINDER, enabled: true };

test('off by default', () => {
  expect(DEFAULT_REMINDER.enabled).toBe(false);
  expect(reminderTime(at(9), DEFAULT_REMINDER, at(9, 5))).toBeNull();
});

describe('reminderTime', () => {
  test('interval after the last feed started', () => {
    expect(reminderTime(at(9), on, at(9, 5))).toBe(at(12));
  });
  test('nothing without feeds, or once the time has passed', () => {
    expect(reminderTime(undefined, on, at(9))).toBeNull();
    expect(reminderTime(at(9), on, at(12, 1))).toBeNull();
  });
  test('skips the quiet window instead of postponing', () => {
    expect(reminderTime(at(20), on, at(20, 5))).toBeNull(); // 11pm
    expect(reminderTime(at(3), on, at(3, 5))).toBeNull(); // 6am
    expect(reminderTime(at(4), on, at(4, 5))).toBe(at(7)); // 7am is outside
    expect(reminderTime(at(20), { ...on, quietOvernight: false }, at(20, 5))).toBe(at(23));
  });
});

test('isQuietTime boundaries', () => {
  expect(isQuietTime(at(21, 59))).toBe(false);
  expect(isQuietTime(at(22))).toBe(true);
  expect(isQuietTime(at(6, 59))).toBe(true);
  expect(isQuietTime(at(7))).toBe(false);
});

test('intervalLabel', () => {
  expect(intervalLabel(120)).toBe('2h');
  expect(intervalLabel(150)).toBe('2½h');
});

test('reminderContent', () => {
  const last = { kind: 'bottle' as const, side: null, amountMl: 120, milk: 'formula' as const, startedAt: at(9, 15) };
  expect(reminderContent(last, { side: 'left' }, 180, 'ml', true)).toEqual({
    title: "It's been 3 hours since the last feed",
    body: 'Last: bottle · 120 ml formula at 9:15am · Next side: right',
  });
  expect(reminderContent(last, { side: 'left' }, 150, 'ml', false).title).toBe("It's been 2½ hours since the last feed");
  expect(reminderContent(last, undefined, 180, 'ml', false).body).toBe('Last: bottle · 120 ml formula at 9:15am');
});
