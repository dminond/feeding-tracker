import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { clampLastFeedTime, type Feed, type Side } from '@/lib/feeds';

export async function getCurrentBabyId(db: SQLiteDatabase): Promise<string> {
  const row = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM babies WHERE deletedAt IS NULL ORDER BY createdAt LIMIT 1',
  );
  if (!row) throw new Error('No baby row — migrate() should have created one');
  return row.id;
}

/** Feeds started at or after `since`, oldest first. */
export async function listFeeds(db: SQLiteDatabase, babyId: string, since: number): Promise<Feed[]> {
  return db.getAllAsync<Feed>(
    `SELECT * FROM feeds
     WHERE babyId = ? AND deletedAt IS NULL AND startedAt >= ?
     ORDER BY startedAt`,
    babyId,
    since,
  );
}

export async function getLastFeeds(db: SQLiteDatabase, babyId: string, count: number): Promise<Feed[]> {
  const rows = await db.getAllAsync<Feed>(
    `SELECT * FROM feeds
     WHERE babyId = ? AND deletedAt IS NULL
     ORDER BY startedAt DESC LIMIT ?`,
    babyId,
    count,
  );
  return rows.reverse();
}

export async function addFeed(db: SQLiteDatabase, babyId: string, side: Side, now = Date.now()): Promise<string> {
  const id = Crypto.randomUUID();
  await db.runAsync(
    `INSERT INTO feeds (id, babyId, side, startedAt, endedAt, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, NULL, ?, ?)`,
    id,
    babyId,
    side,
    now,
    now,
    now,
  );
  return id;
}

/** Soft delete, so a future sync can propagate it. */
export async function deleteFeed(db: SQLiteDatabase, id: string, now = Date.now()): Promise<void> {
  await db.runAsync('UPDATE feeds SET deletedAt = ?, updatedAt = ? WHERE id = ?', now, now, id);
}

/** Move the latest feed's start time, keeping it after the previous feed and not in the future. */
export async function setLastFeedTime(db: SQLiteDatabase, babyId: string, requested: number, now = Date.now()) {
  const rows = await getLastFeeds(db, babyId, 2);
  const last = rows.at(-1);
  const prev = rows.length === 2 ? rows[0] : undefined;
  if (!last) return;
  const startedAt = clampLastFeedTime(requested, prev?.startedAt ?? null, now);
  await db.runAsync('UPDATE feeds SET startedAt = ?, updatedAt = ? WHERE id = ?', startedAt, now, last.id);
}
