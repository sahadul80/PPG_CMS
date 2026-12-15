import type { JsonValue } from '../types/json.js'
import 'server-only'
import { eq } from 'drizzle-orm'
import { db, withDbRetry } from './db.js'
import { siteSettings } from './schema.js'

export type CmsSettingReadResult<T> = {
  value: T | null
  source: 'mysql'
  snapshotAt: null
  snapshotAgeMs: null
}

/** Read one CMS setting from the Hostinger-compatible MySQL database. */
export async function readCmsSettingValueInfo<T = JsonValue>(key: string): Promise<CmsSettingReadResult<T>> {
  if (!key.trim() || key.length > 240) throw new Error('Invalid CMS setting key.')
  const database = db
  if (!database) throw new Error('DATABASE_URL is not configured.')
  const rows = await withDbRetry(() => database.select({ value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, key))
    .limit(1))
  return { value: (rows[0]?.value as T | undefined) ?? null, source: 'mysql', snapshotAt: null, snapshotAgeMs: null }
}

/** Convenience wrapper for readers that only need the stored value. */
export async function readCmsSettingValue<T = JsonValue>(key: string): Promise<T | null> {
  return (await readCmsSettingValueInfo<T>(key)).value
}
