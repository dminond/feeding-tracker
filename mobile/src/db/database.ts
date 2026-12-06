import { Paths } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'feeding.db';

/**
 * iOS App Group shared with the (future) home/lock-screen widget, so the widget
 * can read the same database. Must match `com.apple.security.application-groups`
 * in app.json.
 */
export const APP_GROUP = 'group.com.dminond.feedingtracker';

/**
 * Where the database file lives. On iOS, use the App Group container when the
 * entitlement is present (dev/production builds); otherwise fall back to the
 * default directory (Expo Go, Android, simulators without signing).
 */
export function databaseDirectory(): string | undefined {
  if (Platform.OS !== 'ios') return undefined;
  try {
    const container = Paths.appleSharedContainers?.[APP_GROUP];
    return container ? decodeURI(container.uri.replace(/^file:\/\//, '')) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Schema migrations, applied in order. Index + 1 is the resulting
 * `PRAGMA user_version`. Never edit a shipped migration — append a new one.
 */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE babies (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL,
    deletedAt INTEGER
  );
  CREATE TABLE feeds (
    id TEXT PRIMARY KEY NOT NULL,
    babyId TEXT NOT NULL REFERENCES babies(id),
    side TEXT NOT NULL CHECK (side IN ('left', 'right')),
    startedAt INTEGER NOT NULL,
    endedAt INTEGER,
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL,
    deletedAt INTEGER
  );
  CREATE INDEX feeds_baby_started ON feeds (babyId, startedAt);
  `,
  `
  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
  // 3: bottle feeds. SQLite can't change CHECK constraints in place, so rebuild the table.
  `
  CREATE TABLE feeds_v3 (
    id TEXT PRIMARY KEY NOT NULL,
    babyId TEXT NOT NULL REFERENCES babies(id),
    kind TEXT NOT NULL CHECK (kind IN ('breast', 'bottle')),
    side TEXT CHECK (side IN ('left', 'right')),
    amountMl REAL CHECK (amountMl IS NULL OR amountMl > 0),
    milk TEXT CHECK (milk IN ('breast_milk', 'formula')),
    startedAt INTEGER NOT NULL,
    endedAt INTEGER,
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL,
    deletedAt INTEGER,
    CHECK (
      (kind = 'breast' AND side IS NOT NULL AND amountMl IS NULL AND milk IS NULL) OR
      (kind = 'bottle' AND side IS NULL)
    )
  );
  INSERT INTO feeds_v3 (id, babyId, kind, side, startedAt, endedAt, createdAt, updatedAt, deletedAt)
    SELECT id, babyId, 'breast', side, startedAt, endedAt, createdAt, updatedAt, deletedAt FROM feeds;
  DROP TABLE feeds;
  ALTER TABLE feeds_v3 RENAME TO feeds;
  CREATE INDEX feeds_baby_started ON feeds (babyId, startedAt);
  CREATE INDEX feeds_baby_kind_started ON feeds (babyId, kind, startedAt);
  `,
];

export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    const next = version + 1;
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(sql);
      await txn.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }

  // Every install has at least one baby; multiple babies (twins) is a later feature.
  // The name starts empty and is set (optionally) during onboarding.
  const baby = await db.getFirstAsync('SELECT id FROM babies WHERE deletedAt IS NULL LIMIT 1');
  if (!baby) {
    const now = Date.now();
    await db.runAsync(
      'INSERT INTO babies (id, name, createdAt, updatedAt) VALUES (?, ?, ?, ?)',
      Crypto.randomUUID(),
      '',
      now,
      now,
    );
  }
}
