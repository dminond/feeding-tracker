import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { clampLastFeedTime, type Feed, type Side } from '@/lib/feeds';
import { type ImportedFeed, withoutDuplicates } from '@/lib/transfer';

export interface Baby {
  id: string;
  name: string;
}

export async function getCurrentBaby(db: SQLiteDatabase): Promise<Baby> {
  const row = await db.getFirstAsync<Baby>(
    'SELECT id, name FROM babies WHERE deletedAt IS NULL ORDER BY createdAt LIMIT 1',
  );
  if (!row) throw new Error('No baby row — migrate() should have created one');
  return row;
}

export async function getCurrentBabyId(db: SQLiteDatabase): Promise<string> {
  return (await getCurrentBaby(db)).id;
}

export async function setBabyName(db: SQLiteDatabase, babyId: string, name: string): Promise<void> {
  await db.runAsync('UPDATE babies SET name = ?, updatedAt = ? WHERE id = ?', name.trim(), Date.now(), babyId);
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

/** Which of `incoming` aren't already in the app. */
export async function newFeedsOnly(db: SQLiteDatabase, babyId: string, incoming: ImportedFeed[]): Promise<ImportedFeed[]> {
  if (!incoming.length) return [];
  const existing = await db.getAllAsync<ImportedFeed>(
    'SELECT side, startedAt FROM feeds WHERE babyId = ? AND deletedAt IS NULL AND startedAt BETWEEN ? AND ?',
    babyId,
    incoming[0].startedAt - 60_000,
    incoming[incoming.length - 1].startedAt + 60_000,
  );
  return withoutDuplicates(incoming, existing);
}

/** Insert imported feeds (skipping ones already present). Returns how many were added. */
export async function importFeeds(db: SQLiteDatabase, babyId: string, incoming: ImportedFeed[]): Promise<number> {
  const fresh = await newFeedsOnly(db, babyId, incoming);
  const now = Date.now();
  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const f of fresh) {
      await txn.runAsync(
        `INSERT INTO feeds (id, babyId, side, startedAt, endedAt, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, NULL, ?, ?)`,
        Crypto.randomUUID(),
        babyId,
        f.side,
        f.startedAt,
        now,
        now,
      );
    }
  });
  return fresh.length;
}
