// Transfer format for moving history from the PWA into the native app.
//
// The PWA builds:  feedingtracker://import?d=<base64url(JSON)>
// JSON:            { "v": 1, "f": [[unixSeconds, "l" | "r"], ...] }
//
// Keep this in sync with `transferLink()` in ../../../index.html.

import type { Side } from './feeds';

export interface ImportedFeed {
  side: Side;
  startedAt: number; // ms
}

export type ParseResult = { ok: true; feeds: ImportedFeed[] } | { ok: false; error: string };

const MAX_FEEDS = 10_000;
const EARLIEST = Date.UTC(2020, 0, 1);
const DAY = 86_400_000;
const DUPLICATE_WINDOW_MS = 60_000;

function base64UrlDecode(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  return atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
}

export function base64UrlEncode(s: string): string {
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Encode feeds the same way the PWA does (used by tests). */
export function encodeTransfer(feeds: ImportedFeed[]): string {
  const f = feeds.map((x) => [Math.round(x.startedAt / 1000), x.side === 'left' ? 'l' : 'r']);
  return base64UrlEncode(JSON.stringify({ v: 1, f }));
}

/**
 * Pull the payload out of whatever the user has: the raw `d` value, a full
 * `feedingtracker://import?d=...` link, or text containing that link.
 */
export function extractPayload(input: string): string | null {
  const trimmed = input.trim();
  const fromLink = trimmed.match(/[?&]d=([A-Za-z0-9_-]+)/);
  if (fromLink) return fromLink[1];
  if (/^[A-Za-z0-9_-]+$/.test(trimmed)) return trimmed;
  return null;
}

export function parseTransfer(payload: string, now = Date.now()): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(base64UrlDecode(payload));
  } catch {
    return { ok: false, error: "This transfer link looks damaged. Try copying it again." };
  }
  if (!data || typeof data !== 'object' || (data as { v?: unknown }).v !== 1 || !Array.isArray((data as { f?: unknown }).f)) {
    return { ok: false, error: "This transfer link isn't one we recognize. Try updating the web app and copying it again." };
  }
  const rows = (data as { f: unknown[] }).f;
  if (rows.length > MAX_FEEDS) return { ok: false, error: 'This transfer link has too many feeds.' };

  const feeds: ImportedFeed[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const [secs, s] = row;
    if (typeof secs !== 'number' || (s !== 'l' && s !== 'r')) continue;
    const startedAt = secs * 1000;
    if (startedAt < EARLIEST || startedAt > now + DAY) continue;
    feeds.push({ side: s === 'l' ? 'left' : 'right', startedAt });
  }
  feeds.sort((a, b) => a.startedAt - b.startedAt);
  return { ok: true, feeds };
}

/**
 * Drop feeds already in the app (same side within a minute), and duplicates
 * within the import itself. Safe to import the same link twice.
 */
export function withoutDuplicates(incoming: ImportedFeed[], existing: readonly ImportedFeed[]): ImportedFeed[] {
  const seen = [...existing];
  const result: ImportedFeed[] = [];
  for (const f of incoming) {
    const dup = seen.some((e) => e.side === f.side && Math.abs(e.startedAt - f.startedAt) < DUPLICATE_WINDOW_MS);
    if (!dup) {
      result.push(f);
      seen.push(f);
    }
  }
  return result;
}
