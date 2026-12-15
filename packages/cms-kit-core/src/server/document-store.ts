import type { ExternalValue, JsonValue } from '../types/json.js'
import 'server-only'
import { db } from './db.js'
import { siteSettings } from './schema.js'
import { readCmsSettingValue } from './settings-store.js'

/** JSON-shaped CMS documents are stored and read only from the configured MySQL database. */
function validateDocumentName(name: string) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}\.json$/.test(name)) throw new Error('Document names must be safe .json filenames.')
  return name
}

export async function readCmsDocument<T = JsonValue>(name: string): Promise<T | null> {
  name = validateDocumentName(name)
  const key = `cms-document:${name}`
  return readCmsSettingValue<T>(key)
}

export async function writeCmsDocument(name: string, value: ExternalValue): Promise<void> {
  name = validateDocumentName(name)
  if (!db) throw new Error('MySQL is not configured. Set DATABASE_URL.')
  const key = `cms-document:${name}`
  await db.insert(siteSettings).values({ key, value, updatedAt: new Date() }).onDuplicateKeyUpdate({ set: { value, updatedAt: new Date() } })
}
