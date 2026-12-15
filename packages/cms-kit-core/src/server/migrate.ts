import { sql } from 'drizzle-orm'
import type { CmsPlugin } from '../plugin.js'
import { db, executeRawMigration } from './db.js'

type Log = (message: string) => void

/** Apply plugin migrations in dependency order using MySQL 8 / MariaDB DDL. */
export async function runMigrations(plugins: readonly CmsPlugin[], options: { log?: Log } = {}): Promise<void> {
  const log = options.log ?? (() => undefined)
  if (!db) throw new Error('DATABASE_URL is not configured. Use a mysql:// connection URL.')
  await db.execute(sql`CREATE TABLE IF NOT EXISTS cms_kit_migrations (
    plugin VARCHAR(100) NOT NULL, id VARCHAR(100) NOT NULL, applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), adopted TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (plugin, id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
  const applied = new Set(((await db.execute(sql`SELECT plugin, id FROM cms_kit_migrations`)).rows as Array<{ plugin: string; id: string }>).map((row) => `${row.plugin}/${row.id}`))

  for (const plugin of plugins) {
    for (const migration of plugin.migrations ?? []) {
      const key = `${plugin.id}/${migration.id}`
      if (applied.has(key)) continue
      // Migrations use CREATE TABLE IF NOT EXISTS / idempotent seed upserts.
      // Always re-run an unrecorded migration so a previous interrupted run can
      // safely finish creating tables that were not reached before the failure.
      log(`apply   ${key}`)
      await executeRawMigration(migration.sql)
      await db.execute(sql`INSERT IGNORE INTO cms_kit_migrations (plugin, id, adopted) VALUES (${plugin.id}, ${migration.id}, 0)`)
    }
  }
  log('migrations complete')
}