import { describe, expect, test } from '@jest/globals';

import { base64UrlEncode, encodeTransfer, extractPayload, type ImportedFeed, parseTransfer, withoutDuplicates } from '../transfer';

const NOW = Date.UTC(2026, 10, 3, 12);
const t = (h: number, m = 0) => Date.UTC(2026, 10, 3, h, m);

describe('parseTransfer', () => {
  test('round-trips what the PWA encodes', () => {
    const feeds: ImportedFeed[] = [
      { side: 'left', startedAt: t(1) },
      { side: 'right', startedAt: t(4, 30) },
    ];
    expect(parseTransfer(encodeTransfer(feeds), NOW)).toEqual({ ok: true, feeds });
  });

  test('matches the exact PWA encoding', () => {
    // What index.html produces: btoa(JSON.stringify({v:1,f:[[secs,'l']]})) made URL-safe.
    const secs = t(1) / 1000;
    const payload = base64UrlEncode(`{"v":1,"f":[[${secs},"l"]]}`);
    expect(parseTransfer(payload, NOW)).toEqual({ ok: true, feeds: [{ side: 'left', startedAt: t(1) }] });
  });

  test('sorts, and skips junk rows and impossible times', () => {
    const payload = base64UrlEncode(
      JSON.stringify({ v: 1, f: [[t(5) / 1000, 'r'], [t(2) / 1000, 'l'], ['x', 'l'], [t(3) / 1000, 'z'], [100, 'l'], [NOW / 1000 + 5 * 86400, 'l']] }),
    );
    const r = parseTransfer(payload, NOW);
    expect(r.ok && r.feeds.map((f) => f.startedAt)).toEqual([t(2), t(5)]);
  });

  test('rejects garbage and unknown versions', () => {
    expect(parseTransfer('!!!', NOW).ok).toBe(false);
    expect(parseTransfer(base64UrlEncode('not json'), NOW).ok).toBe(false);
    expect(parseTransfer(base64UrlEncode('{"v":2,"f":[]}'), NOW).ok).toBe(false);
  });
});

describe('extractPayload', () => {
  test('accepts a link, text containing a link, or the raw payload', () => {
    expect(extractPayload('feedingtracker://import?d=abc-_123')).toBe('abc-_123');
    expect(extractPayload('Open this: feedingtracker://import?d=XYZ thanks')).toBe('XYZ');
    expect(extractPayload('  abcDEF  ')).toBe('abcDEF');
    expect(extractPayload('hello world')).toBeNull();
  });
});

describe('withoutDuplicates', () => {
  test('skips feeds already in the app and repeats within the import', () => {
    const existing = [{ side: 'left' as const, startedAt: t(1) }];
    const incoming: ImportedFeed[] = [
      { side: 'left', startedAt: t(1) + 30_000 }, // same feed, within a minute
      { side: 'right', startedAt: t(1) + 30_000 }, // different side → keep
      { side: 'left', startedAt: t(3) },
      { side: 'left', startedAt: t(3) }, // repeated in import
    ];
    expect(withoutDuplicates(incoming, existing)).toEqual([incoming[1], incoming[2]]);
  });
});
