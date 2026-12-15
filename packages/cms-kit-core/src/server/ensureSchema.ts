import { db } from './db.js'
import { assertRequiredColumns } from './schema-validation.js'
import { getCms } from '../cms.js'

const CORE_REQUIRED_COLUMNS = {
  cms_sites: ['id', 'site_key', 'name'],
  cms_users: ['id', 'site_id', 'email', 'password_hash', 'role', 'status', 'session_version'],
  media_items: ['id', 'site_id', 'src', 'storage_key', 'storage_bucket', 'content_type', 'size_bytes', 'is_public', 'status'],
  media_blobs: ['media_id', 'blob_data', 'sha256', 'created_at'],
  site_settings: ['id', 'key', 'site_id', 'value', 'updated_at'],
} as const

let ready: Promise<void> | null = null

/**
 * Read-only guard: verifies that core and every registered plugin's tables exist.
 * Runtime requests never create or alter tables; run `npx cms-kit migrate` (or `cms.migrate()`) instead.
 */
export function ensureCmsSchema(): Promise<void> {
  if (!db) return Promise.reject(new Error('Database is not configured.'))
  const database = db
  ready ??= (async () => {
    const required: Record<string, readonly string[]> = { ...CORE_REQUIRED_COLUMNS }
    for (const plugin of getCms()?.plugins ?? []) Object.assign(required, plugin.requiredColumns ?? {})
    await assertRequiredColumns(database, required, 'CMS')
  })().catch((error) => { ready = null; throw error })
  return ready
}

/** Alias kept for plugin code that validates only the navigation contract. */
export const ensureNavigationTypographySchema = ensureCmsSchema
