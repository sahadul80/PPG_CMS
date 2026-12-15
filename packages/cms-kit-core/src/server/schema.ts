import { sql } from 'drizzle-orm'
import { mysqlTable, text, varchar, datetime, json, boolean, bigint, index, customType, char } from 'drizzle-orm/mysql-core'
import type { Buffer } from 'node:buffer'

/**
 * Drizzle 0.45.4 in this workspace does not expose the `longblob` convenience
 * export. Keep the inferred value as a Node Buffer while emitting native
 * MySQL LONGBLOB DDL. The paired SQL migration also declares LONGBLOB.
 */
const longblob = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'longblob'
  },
})

/** MySQL schema objects used by typed Drizzle queries. Plugin-owned tables are defined in their SQL migrations. */
const id = (name = 'id') => bigint(name, { mode: 'number' }).autoincrement().notNull()
const createdAt = (name = 'created_at') => datetime(name, { mode: 'date', fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)

export const cmsSites = mysqlTable('cms_sites', {
  id: id().primaryKey(),
  siteKey: varchar('site_key', { length: 120 }).notNull().unique(),
  name: text('name').notNull().default(''),
  primaryDomain: varchar('primary_domain', { length: 255 }),
  baseUrl: text('base_url'),
  defaultLocale: varchar('default_locale', { length: 16 }).notNull().default('en'),
  supportedLocales: json('supported_locales').$type<string[]>().notNull().default(sql`('["en"]')`),
  identity: json('identity').$type<Record<string, unknown>>().notNull().default(sql`('{}')`),
  settings: json('settings').$type<Record<string, unknown>>().notNull().default(sql`('{}')`),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: createdAt(),
  updatedAt: createdAt('updated_at'),
})

export const mediaItems = mysqlTable('media_items', {
  id: id().primaryKey(),
  siteId: bigint('site_id', { mode: 'number' }).notNull().default(1).references(() => cmsSites.id),
  src: text('src').notNull(),
  storageKey: varchar('storage_key', { length: 700 }),
  storageBucket: varchar('storage_bucket', { length: 64 }).notNull().default('uploads'),
  contentType: varchar('content_type', { length: 120 }),
  sizeBytes: bigint('size_bytes', { mode: 'number' }),
  isPublic: boolean('is_public').notNull().default(false),
  status: varchar('status', { length: 20 }).notNull().default('ready'),
  uploadedBy: varchar('uploaded_by', { length: 254 }),
  altEn: text('alt_en').notNull().default(''),
  altBn: text('alt_bn').notNull().default(''),
  captionEn: text('caption_en'),
  captionBn: text('caption_bn'),
  kind: varchar('kind', { length: 20 }).notNull().default('image'),
  hoverSrc: text('hover_src'),
  createdAt: createdAt(),
  updatedAt: createdAt('updated_at'),
}, (table) => ({ siteIdx: index('media_items_site_id_idx').on(table.siteId) }))

/** File bytes are stored separately from media metadata so collection queries never load BLOBs. */
export const mediaBlobs = mysqlTable('media_blobs', {
  mediaId: bigint('media_id', { mode: 'number' }).notNull().primaryKey().references(() => mediaItems.id, { onDelete: 'cascade' }),
  blobData: longblob('blob_data').notNull(),
  sha256: char('sha256', { length: 64 }).notNull(),
  createdAt: createdAt(),
})

export const siteSettings = mysqlTable('site_settings', {
  id: id().primaryKey(),
  siteId: bigint('site_id', { mode: 'number' }).notNull().default(1).references(() => cmsSites.id),
  key: varchar('key', { length: 100 }).notNull().unique(),
  value: json('value').$type<unknown>().notNull(),
  updatedAt: createdAt('updated_at'),
})

export const adminAuditLog = mysqlTable('admin_audit_log', {
  id: id().primaryKey(),
  actorEmail: varchar('actor_email', { length: 254 }).notNull(),
  action: varchar('action', { length: 80 }).notNull(),
  entity: varchar('entity', { length: 120 }),
  entityId: varchar('entity_id', { length: 255 }),
  metadata: json('metadata').$type<unknown>(),
  ipAddress: varchar('ip_address', { length: 64 }),
  userAgent: text('user_agent'),
  createdAt: createdAt(),
}, (table) => ({ actorCreatedIdx: index('admin_audit_log_actor_created_idx').on(table.actorEmail, table.createdAt), createdIdx: index('admin_audit_log_created_idx').on(table.createdAt) }))
