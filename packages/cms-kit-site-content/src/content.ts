import type { ExternalValue, JsonObject } from '@cms-kit/core/types/json'
import { sql } from 'drizzle-orm'
import { revalidatePath, revalidateTag } from 'next/cache'
import { db, withDbRetry, withDbTransaction, type CmsDbExecutor } from '@cms-kit/core/server/db'
import { buildContentRoute, canonicalizeCmsRoute, getContentRouteParent } from '@cms-kit/core/content/routes'
import { normalizeMediaSrc } from '@cms-kit/core/mediaUrl'
import { ensureCmsSchema } from '@cms-kit/core/server/ensureSchema'
import { getActiveCmsSiteId } from '@cms-kit/core/server/activeSite'
import { COMPONENTS, CONTENT_COLLECTION_ROUTES, CORE_KEYS, DEFAULT_CONTENT_PARENT, NEWS_COMPONENTS, FIXED_CONTENT_PARENT, PPG_CONTENT_COMPONENTS, isPpgContentComponent, getDefaultContentParent, SLUG_PATTERN, storageKeys, type ContentComponent, type ContentRecord, type ContentValues, type FeedItem } from '@cms-kit/core/content/components'
import { normalizeCmsTypography } from '@cms-kit/core/theme/cmsTypography'
import type { PageData, Bilingual } from '@cms-kit/core/types/entityType'

type Row = {
  id?: number | string | null
  component?: string | null
  slug?: string | null
  status?: string | null
  title_en?: string | null
  title_bn?: string | null
  summary_en?: string | null
  summary_bn?: string | null
  body_en?: string | null
  body_bn?: string | null
  image_src?: string | null
  published_at?: Date | string | null
  updated_at?: Date | string | null
  route_parent?: string | null
  attributes?: unknown
  render_cache?: unknown
  href?: string | null
  menu_type?: string | null
  [key: string]: unknown
}
type MutableSection = JsonObject
const asRecord = (value: unknown): JsonObject | null => {
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as JsonObject : null
    } catch { return null }
  }
  return value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date) && !(value instanceof Uint8Array) ? value as JsonObject : null
}
const stringValue = (value: unknown): string => typeof value === 'string' ? value : ''
const isoDate = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').slice(0, 10))
const isoTimestamp = (value: unknown) => {
  if (value instanceof Date) return value.toISOString()
  const raw = String(value || '')
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,6})?$/.test(raw)) {
    const parsed = new Date(`${raw.replace(' ', 'T')}Z`)
    return Number.isNaN(parsed.getTime()) ? raw : parsed.toISOString()
  }
  return raw
}
const database = () => { if (!db) throw new Error('DATABASE_URL is not configured'); return db }

export class ContentError extends Error { constructor(message: string, public status = 400, public field?: string) { super(message) } }

export function isComponent(value: ExternalValue): value is ContentComponent { return isPpgContentComponent(value) }

/** Seed-catalogue detection existed for the original app's bundled data; the toolkit ships no seed catalogue. */
function isSeedCatalogueImage(_row: Row, _attrs: JsonObject): boolean {
  return false
}

/**
 * Older CMS exports stored media keys or `{ src }` objects in JSON attributes,
 * while current records use the `image_src` column. Resolve both shapes into a
 * browser-safe public URL and keep legacy MySQL-backed media paths on the guarded
 * compatibility endpoint.
 */
function storedImageSource(row: Row, attrs: JsonObject) {
  const imageManaged = String(attrs.imageManaged || '').toLowerCase() === 'true'
  const attributeCandidates = [attrs.image, attrs.imageSrc, attrs.image_url]
  // When the editor has explicitly selected a new CMS image, that value takes
  // precedence over an older seed/legacy image that may still be present in the
  // image_src column. Otherwise prefer the canonical column, then legacy attrs.
  const candidates = imageManaged
    ? [...attributeCandidates, row.image_src]
    : [row.image_src, ...attributeCandidates]

  for (const raw of candidates) {
    const candidate = raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as JsonObject).src ?? (raw as JsonObject).url
      : raw
    if (typeof candidate !== 'string') continue
    const value = candidate.trim()
    if (!value || /^(?:data|blob|javascript):/i.test(value) || value.startsWith('//')) continue
    if (/^media\//i.test(value)) return normalizeMediaSrc(value)
    if (/^\/?uploads\/media\//i.test(value)) return normalizeMediaSrc(value.startsWith('/') ? value : `/${value}`)
    if (value.startsWith('/') || /^https?:\/\//i.test(value)) return normalizeMediaSrc(value)
  }
  return ''
}

function toRecord(row: Row): ContentRecord {
  const attrs = (asRecord(row.attributes) ?? {}) as JsonObject
  const seedSource = String(attrs.seedSource || '')
  const imageManaged = String(attrs.imageManaged || '').toLowerCase() === 'true'
  const knownSeedImage = !imageManaged && isSeedCatalogueImage(row, attrs)
  // Keep seed artwork out of the CMS image field. Otherwise editing an unrelated
  // field could silently turn a bundled or legacy stock image into a CMS image.
  const savedImage = storedImageSource(row, attrs)
  const editableImage = savedImage && !knownSeedImage && (imageManaged || !seedSource) ? savedImage : ''
  const values: ContentValues = {
    title_en: stringValue(row.title_en), title_bn: stringValue(row.title_bn), summary_en: stringValue(row.summary_en), summary_bn: stringValue(row.summary_bn),
    body_en: stringValue(row.body_en), body_bn: stringValue(row.body_bn), image: editableImage, date: isoDate(row.published_at),
  }
  for (const [k, v] of Object.entries(attrs)) values[k] = v == null ? '' : k === 'typography' && typeof v === 'object' ? JSON.stringify(v) : String(v)
  values.image = editableImage
  values.routeParent = stringValue(row.route_parent) || String(attrs.routeParent || '') || getDefaultContentParent(isComponent(row.component) ? row.component : 'project')
  const component = isComponent(row.component) ? row.component : 'project'
  const status = row.status === 'draft' || row.status === 'hidden' ? row.status : 'published'
  return { id: Number(row.id), component, slug: stringValue(row.slug), status, values, publishedAt: isoDate(row.published_at), updatedAt: isoTimestamp(row.updated_at) }
}

/** Validates form values against the component's field definitions and splits core columns from attributes. */
export function validateValues(component: ContentComponent, slug: string, input: JsonObject, existingRouteParent?: string) {
  const def = COMPONENTS[component]
  if (!SLUG_PATTERN.test(slug) || slug.length > 120) throw new ContentError('Slug must use lowercase letters, numbers and single hyphens (e.g. safe-water-project).', 400, 'slug')
  // News and case studies belong to their dedicated canonical collections.
  // Never permit a form payload or stale database value to move them elsewhere.
  const fixedParent = FIXED_CONTENT_PARENT[component]
  const requestedParent = typeof input.routeParent === 'string' && input.routeParent.trim() ? input.routeParent.trim() : ''
  const rawParent = fixedParent || requestedParent || existingRouteParent || getDefaultContentParent(component)
  const normalizedParent = rawParent.length > 1 ? rawParent.replace(/\/+$/, '') : (rawParent || '/')
  const routeParent = fixedParent ? normalizedParent : canonicalizeCmsRoute(normalizedParent)
  if (!/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)?$/.test(routeParent)) {
    throw new ContentError('Choose a valid destination page from the list.', 400, 'routeParent')
  }
  // Destination pages can be nested to any CMS navigation depth. The route regex above
  // validates each segment, so there is intentionally no submenu-depth cap.
  const clean: ContentValues = {}
  for (const field of def.fields) {
    const keys = field.bilingual ? [`${field.key}_en`, `${field.key}_bn`] : [field.key]
    for (const key of keys) {
      const raw = input[key]
      const value = raw == null ? '' : String(raw).trim()
      const label = field.bilingual ? field.label : field.label
      if (field.required && !value && (!field.bilingual || key.endsWith('_en'))) throw new ContentError(`${label} is required.`, 400, key)
      if (field.max && value.length > field.max) throw new ContentError(`${label} must be ${field.max} characters or fewer.`, 400, key)
      if (value) {
        if (field.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ContentError(`${label} must be a valid date.`, 400, key)
        if (field.type === 'number' && (!/^\d+(\.\d+)?$/.test(value) || (field.key === 'displayOrder' && (!/^\d+$/.test(value) || Number(value) > 100000)))) throw new ContentError(field.key === 'displayOrder' ? `${label} must be a whole number from 0 to 100000.` : `${label} must be a number.`, 400, key)
        if (field.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) throw new ContentError(`${label} must be a valid email.`, 400, key)
        if (field.type === 'select' && !field.options?.includes(value)) throw new ContentError(`${label} has an unsupported value.`, 400, key)
        if (['image', 'url'].includes(field.type) && (/^(data|blob|javascript):/i.test(value) || !/^(\/|https:\/\/)/i.test(value))) throw new ContentError(`${label} must start with / or https:// (no embedded media).`, 400, key)
      }
      clean[key] = value
    }
  }
  const attributes: JsonObject = {}
  for (const key of storageKeys(def)) if (!CORE_KEYS.includes(key) && clean[key]) attributes[key] = clean[key]
  const typography = normalizeCmsTypography(input.typography)
  if (typography) attributes.typography = typography
  return { clean, attributes, routeParent }
}

function collectionPageSnapshot(routeParent: string, component: ContentComponent): PageData | null {
  const definition = CONTENT_COLLECTION_ROUTES.find((route) => route.slug === routeParent)
  if (routeParent === '/') {
    const label = COMPONENTS[component].plural
    return {
      slug: '/',
      title: { en: 'Home', bn: '' },
      subtitle: { en: '', bn: '' },
      status: 'published',
      sortOrder: -1,
      sections: [{
        type: 'contentFeed', visible: true,
        heading: { en: label, bn: '' },
        components: [component], items: [], columns: 3,
        contentCollection: { enabled: true, component, maxItems: 12, layout: 'grid', columns: 3, gap: 24, viewportItems: 3, showSearch: true, showCategoryFilter: true, showYearFilter: true },
      }],
    }
  }
  if (!definition) return null
  return {
    slug: definition.slug, title: definition.title, subtitle: definition.subtitle, status: 'published', sortOrder: 0,
    sections: [{
      type: 'contentFeed', visible: true, heading: definition.heading, components: [component], items: [], columns: 3,
      contentCollection: { enabled: true, component, maxItems: 12, layout: 'grid', columns: 3, gap: 24, viewportItems: 3, showSearch: true, showCategoryFilter: true, showYearFilter: true },
    }],
  }
}

/** Ensure content has a real destination page and a one-type content-feed section. */
function dbTimestampMs(value: unknown): number {
  if (value instanceof Date) return value.getTime()
  const raw = String(value ?? '').trim()
  if (!raw) return Number.NaN
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,6})?$/.test(raw) ? `${raw.replace(' ', 'T')}Z` : raw
  return Date.parse(normalized)
}

async function appendPageRevision(execute: CmsDbExecutor, row: Row, actorEmail?: string) {
  if (row.render_cache == null) return
  const pageId = Number(row.id)
  const versionResult = await execute(sql`SELECT COALESCE(MAX(version), 0) + 1 AS next_version FROM page_revisions WHERE page_id = ${pageId}`)
  const version = Number((versionResult.rows[0] as Row | undefined)?.next_version || 1)
  const content = typeof row.render_cache === 'string' ? row.render_cache : JSON.stringify(row.render_cache)
  await execute(sql`INSERT INTO page_revisions (page_id, version, content, created_by) VALUES (${pageId}, ${version}, ${content}, ${actorEmail || 'system:site-content'})`)
}

/** Ensure the destination page has a collection section without racing a Page Builder save. */
async function ensureCollectionSection(routeParent: string, component: ContentComponent, transactionExecutor?: CmsDbExecutor) {
  if (!transactionExecutor) await ensureCmsSchema()
  const destinationPage = FIXED_CONTENT_PARENT[component] || routeParent
  const siteId = await getActiveCmsSiteId()
  let changed = false

  const apply = async (execute: CmsDbExecutor) => {
    let locked = await execute(sql`SELECT id, slug, title_en, title_bn, render_cache, status, updated_at FROM pages WHERE site_id = ${siteId} AND slug = ${destinationPage} LIMIT 1 FOR UPDATE`)
    let row = locked.rows[0] as Row | undefined
    if (!row) {
      const generated = collectionPageSnapshot(destinationPage, component)
      if (!generated) throw new ContentError(`The selected destination page ${routeParent} does not exist. Create the navigation/page first.`, 404, 'routeParent')
      await execute(sql`INSERT INTO pages (slug, title_en, title_bn, subtitle_en, subtitle_bn, render_cache, status, sort_order, updated_at, site_id)
        VALUES (${destinationPage}, ${generated.title.en}, ${generated.title.bn}, ${generated.subtitle?.en ?? ''}, ${generated.subtitle?.bn ?? ''}, ${JSON.stringify(generated)}, 'published', 0, UTC_TIMESTAMP(3), ${siteId})
        ON DUPLICATE KEY UPDATE slug = pages.slug`)
      locked = await execute(sql`SELECT id, slug, title_en, title_bn, render_cache, status, updated_at FROM pages WHERE site_id = ${siteId} AND slug = ${destinationPage} LIMIT 1 FOR UPDATE`)
      row = locked.rows[0] as Row | undefined
    }
    if (!row) throw new ContentError(`Unable to initialize destination page ${destinationPage}.`, 503, 'routeParent')

    const raw = asRecord(row.render_cache) ?? {}
    const sections: MutableSection[] = Array.isArray(raw.sections)
      ? raw.sections.flatMap((section) => { const record = asRecord(section); return record ? [record] : [] })
      : []
    const existingCollectionIndex = sections.findIndex((section) =>
      asRecord(section.contentCollection)?.component === component
      || (section.type === 'contentFeed' && Array.isArray(section.components) && section.components[0] === component)
    )

    if (existingCollectionIndex >= 0) {
      const current = sections[existingCollectionIndex]
      // Explicitly disabled collections stay disabled. Upgrade only the legacy
      // representation, and do so under the page row lock.
      if (current.type === 'contentFeed' && !current.contentCollection) {
        sections[existingCollectionIndex] = {
          ...current,
          components: [component],
          contentCollection: { enabled: true, component, maxItems: 12, layout: 'grid', columns: Number(current.columns) || 3, gap: 24, viewportItems: 3, showSearch: true, showCategoryFilter: true, showYearFilter: true },
        }
        const upgraded = { ...raw, sections }
        await appendPageRevision(execute, row)
        await execute(sql`UPDATE pages SET render_cache = ${JSON.stringify(upgraded)}, updated_at = GREATEST(UTC_TIMESTAMP(3), DATE_ADD(updated_at, INTERVAL 1000 MICROSECOND)) WHERE id = ${Number(row.id)} AND site_id = ${siteId}`)
        changed = true
      }
      return
    }

    const existingCareerSlot = destinationPage === '/careers'
      ? sections.findIndex((section) => section.type === 'noticeList' && /career|job|open opportunities|current vacancies/i.test(stringValue(asRecord(section.heading)?.en)))
      : -1
    const definition = COMPONENTS[component]
    const labels: Record<ContentComponent, { en: string; bn: string }> = {
      project: { en: 'Community initiatives', bn: '' }, news: { en: 'News & updates', bn: '' }, service: { en: 'Services', bn: '' }, enterprise: { en: 'Business profiles', bn: '' },
      'partner-agency': { en: 'Business partners', bn: '' }, 'health-service': { en: 'Professional services', bn: '' },
      'loan-product': { en: 'Service packages', bn: '' }, product: { en: 'Products & services', bn: '' },
      team: { en: 'Our team', bn: '' }, notice: { en: 'Notices', bn: '' }, report: { en: 'Resources', bn: '' },
      job: { en: 'Current vacancies', bn: '' }, 'success-story': { en: 'Case studies', bn: '' }, stat: { en: 'Company impact', bn: '' },
      operation: { en: 'Service process', bn: '' }, reason: { en: 'Why choose People Pulse', bn: '' },
    }
    const previous = existingCareerSlot >= 0 ? sections[existingCareerSlot] : undefined
    const feedSection = {
      type: 'contentFeed', visible: previous?.visible !== false, heading: previous?.heading || labels[component],
      components: [component], items: [], columns: Number(previous?.columns) || 3,
      contentCollection: { enabled: true, component, maxItems: 12, layout: 'grid', columns: Number(previous?.columns) || 3, gap: 24, viewportItems: 3, showSearch: true, showCategoryFilter: true, showYearFilter: true },
      ...(previous?.buttonConfig ? { buttonConfig: previous.buttonConfig } : {}),
    }
    if (existingCareerSlot >= 0) sections[existingCareerSlot] = feedSection
    else sections.push(feedSection)
    const next = { ...raw, slug: destinationPage, title: raw.title || { en: String(row.title_en || definition.plural), bn: String(row.title_bn || '') }, sections, status: String(row.status || 'published') }
    await appendPageRevision(execute, row)
    await execute(sql`UPDATE pages SET render_cache = ${JSON.stringify(next)}, updated_at = GREATEST(UTC_TIMESTAMP(3), DATE_ADD(updated_at, INTERVAL 1000 MICROSECOND)) WHERE id = ${Number(row.id)} AND site_id = ${siteId}`)
    changed = true
  }
  if (transactionExecutor) await apply(transactionExecutor)
  else await withDbTransaction(apply)

  if (changed) {
    revalidatePath(destinationPage === '/' ? '/' : destinationPage)
    revalidateTag('site-content', 'max')
  }
}

const runCms = (query: ReturnType<typeof sql>) => withDbRetry(() => database().execute(query))

export async function slugTaken(component: ContentComponent, slug: string, excludeId?: number, requestedRouteParent?: string, transactionExecutor?: CmsDbExecutor) {
  if (!transactionExecutor) await ensureCmsSchema()
  const routeParent = FIXED_CONTENT_PARENT[component] || requestedRouteParent || getDefaultContentParent(component)
  const siteId = await getActiveCmsSiteId()
  const publicPath = buildContentRoute(routeParent, slug)
  const query = (statement: ReturnType<typeof sql>) => transactionExecutor
    ? transactionExecutor(statement)
    : withDbRetry(() => database().execute(statement))
  // route_parent is the canonical destination column and participates in the
  // unique site/parent/slug index. JSON attributes mirror it for editor payloads.
  const collision = await query(sql`
    SELECT id FROM cms_content_items
    WHERE site_id = ${siteId} AND route_parent = ${routeParent} AND slug = ${slug}
      ${excludeId ? sql`AND id <> ${excludeId}` : sql``}
    LIMIT 1
  `)
  if (collision.rows.length) return true
  const pageConflict = await query(sql`
    SELECT slug FROM pages WHERE site_id = ${siteId} AND slug = ${publicPath}
    UNION ALL
    SELECT href AS slug FROM nav_items WHERE site_id = ${siteId} AND href = ${publicPath} AND COALESCE(menu_type, 'page') = 'page'
    LIMIT 1
  `)
  if (!pageConflict.rows.length) return false
  // PPG service detail routes are rendered by /services/[slug]. A matching page-type
  // navigation item supplies the menu/page-builder identity while the service record
  // supplies the structured service content.
  if (component === 'service' && routeParent === '/services') {
    const serviceMenu = await query(sql`
      SELECT id FROM nav_items WHERE site_id = ${siteId} AND href = ${publicPath} AND COALESCE(menu_type, 'page') = 'page' LIMIT 1
    `)
    if (serviceMenu.rows.length) return false
  }
  return true
}

async function assertPublicRouteAvailable(component: ContentComponent, slug: string, routeParent: string, excludeId?: number, transactionExecutor?: CmsDbExecutor) {
  if (await slugTaken(component, slug, excludeId, routeParent, transactionExecutor)) {
    throw new ContentError(`The route ${routeParent === '/' ? '' : routeParent}/${slug} is already used by another content item or page. Choose a different slug or destination page.`, 409, 'slug')
  }
}

export async function listItems(component?: ContentComponent, q = ''): Promise<ContentRecord[]> {
  await ensureCmsSchema()
  const like = `%${q.trim().toLowerCase()}%`
  const siteId = await getActiveCmsSiteId()
  const ppgTypes = sql.join(PPG_CONTENT_COMPONENTS.map((key) => sql`${key}`), sql`, `)
  const r = await withDbRetry(() => database().execute(sql`
    SELECT * FROM cms_content_items
    WHERE site_id = ${siteId} AND component IN (${ppgTypes})
      AND ${component ? sql`component = ${component}` : sql`TRUE`}
      AND (${q.trim() ? sql`LOWER(CONCAT(title_en, ' ', title_bn, ' ', slug)) LIKE ${like}` : sql`TRUE`})
    ORDER BY published_at DESC, id DESC LIMIT 1000`))
  return (r.rows as Row[]).map(toRecord)
}

export async function getItem(id: number) {
  await ensureCmsSchema()
  const siteId = await getActiveCmsSiteId()
  const ppgTypes = sql.join(PPG_CONTENT_COMPONENTS.map((key) => sql`${key}`), sql`, `)
  const r = await withDbRetry(() => database().execute(sql`SELECT * FROM cms_content_items WHERE site_id = ${siteId} AND id = ${id} AND component IN (${ppgTypes}) LIMIT 1`))
  return r.rows[0] ? toRecord(r.rows[0] as Row) : null
}

function touch() { revalidatePath('/', 'layout'); revalidateTag('site-content', 'max') }

export async function createItem(component: ContentComponent, slug: string, input: JsonObject, status: 'published' | 'draft' | 'hidden' = 'published') {
  await ensureCmsSchema()
  if (!['published', 'draft', 'hidden'].includes(status)) throw new ContentError('Choose a valid visibility status.', 400, 'status')
  const { clean, attributes, routeParent } = validateValues(component, slug, input)
  const fixedParent = FIXED_CONTENT_PARENT[component]
  const siteId = await getActiveCmsSiteId()
  const nextAttributes = {
    ...attributes,
    routeParent,
    ...(fixedParent ? { detailType: component, detailPath: `${fixedParent}/${slug}` } : {}),
    imageManaged: clean.image ? 'true' : 'false',
  }
  const r = await withDbTransaction(async (execute) => {
    await assertPublicRouteAvailable(component, slug, routeParent, undefined, execute)
    await ensureCollectionSection(routeParent, component, execute)
    return execute(sql`
      INSERT INTO cms_content_items (component, slug, title_en, title_bn, summary_en, summary_bn, body_en, body_bn, image_src, published_at, attributes, status, route_parent, site_id)
      VALUES (${component}, ${slug}, ${clean.title_en}, ${clean.title_bn || clean.title_en}, ${clean.summary_en || ''}, ${clean.summary_bn || ''}, ${clean.body_en || ''}, ${clean.body_bn || ''}, ${clean.image || null}, ${clean.date}, ${JSON.stringify(nextAttributes)}, ${status}, ${routeParent}, ${siteId})
      RETURNING *`)
  })
  touch()
  return toRecord(r.rows[0] as Row)
}

export async function updateItem(id: number, slug: string, input: JsonObject, expectedUpdatedAt?: string) {
  const existing = await getItem(id)
  if (!existing) throw new ContentError('This item no longer exists.', 404)
  if (!expectedUpdatedAt) throw new ContentError('Reload this item before saving so the CMS can protect changes made in another session.', 409)
  const { clean, attributes, routeParent } = validateValues(existing.component, slug, input, existing.values.routeParent)
  const siteId = await getActiveCmsSiteId()
  const result = await withDbTransaction(async (execute) => {
    const locked = await execute(sql`SELECT * FROM cms_content_items WHERE site_id = ${siteId} AND id = ${id} AND component IN (${sql.join(PPG_CONTENT_COMPONENTS.map((key) => sql`${key}`), sql`, `)}) LIMIT 1 FOR UPDATE`)
    const row = locked.rows[0] as Row | undefined
    if (!row) throw new ContentError('This item no longer exists.', 404)
    const actualVersion = dbTimestampMs(row.updated_at)
    const expectedVersion = dbTimestampMs(expectedUpdatedAt)
    if (!Number.isFinite(actualVersion) || !Number.isFinite(expectedVersion) || actualVersion !== expectedVersion) {
      throw new ContentError('This item changed in another session. Your form draft is retained; load the latest record and compare before retrying.', 409)
    }

    await assertPublicRouteAvailable(existing.component, slug, routeParent, id, execute)
    await ensureCollectionSection(routeParent, existing.component, execute)
    const lockedRecord = toRecord(row)
    const preservedSystemAttributes = Object.fromEntries(
      ['fieldNews', 'seedSample', 'seedSource', 'detailPath', 'detailType']
        .filter((key) => lockedRecord.values[key])
        .map((key) => [key, lockedRecord.values[key]])
    ) as JsonObject
    const canonicalDetailParent = FIXED_CONTENT_PARENT[lockedRecord.component]
    if (canonicalDetailParent) {
      preservedSystemAttributes.detailType = lockedRecord.component
      preservedSystemAttributes.detailPath = `${canonicalDetailParent}/${slug}`
    } else if (slug !== lockedRecord.slug && preservedSystemAttributes.detailType) {
      const routeBase: Record<string, string> = {
        project: '/community', news: '/news', enterprise: '/business-profiles', notice: '/notices', 'success-story': '/community/case-studies',
        'partner-agency': '/partners', 'health-service': '/service-highlights', 'loan-product': '/service-packages',
      }
      const base = routeBase[String(preservedSystemAttributes.detailType)]
      if (base) preservedSystemAttributes.detailPath = `${base}/${slug}`
    }
    const mergedAttributes = { ...attributes, ...preservedSystemAttributes, routeParent, imageManaged: clean.image ? 'true' : 'false' }
    return execute(sql`
      UPDATE cms_content_items SET slug = ${slug}, route_parent = ${routeParent}, title_en = ${clean.title_en}, title_bn = ${clean.title_bn || clean.title_en},
        summary_en = ${clean.summary_en || ''}, summary_bn = ${clean.summary_bn || ''}, body_en = ${clean.body_en || ''}, body_bn = ${clean.body_bn || ''},
        image_src = ${clean.image || null}, published_at = ${clean.date}, attributes = ${JSON.stringify(mergedAttributes)},
        updated_at = GREATEST(UTC_TIMESTAMP(3), DATE_ADD(updated_at, INTERVAL 1000 MICROSECOND))
      WHERE site_id = ${siteId} AND id = ${id} RETURNING *`)
  })
  const saved = result.rows[0] as Row | undefined
  if (!saved) throw new ContentError('This item could not be saved. Reload and try again.', 409)
  touch()
  return toRecord(saved)
}

export async function setItemStatus(id: number, status: 'published' | 'draft' | 'hidden', expectedUpdatedAt?: string) {
  await ensureCmsSchema()
  if (!expectedUpdatedAt) throw new ContentError('Reload this item before changing visibility so the CMS can protect changes made in another session.', 409)

  const siteId = await getActiveCmsSiteId()
  const ppgTypes = sql.join(PPG_CONTENT_COMPONENTS.map((key) => sql`${key}`), sql`, `)
  const result = await withDbTransaction(async (execute) => {
    const locked = await execute(sql`SELECT * FROM cms_content_items WHERE site_id = ${siteId} AND id = ${id} AND component IN (${ppgTypes}) LIMIT 1 FOR UPDATE`)
    const row = locked.rows[0] as Row | undefined
    if (!row) throw new ContentError('This item no longer exists.', 404)
    const actualVersion = dbTimestampMs(row.updated_at)
    const expectedVersion = dbTimestampMs(expectedUpdatedAt)
    if (!Number.isFinite(actualVersion) || !Number.isFinite(expectedVersion) || actualVersion !== expectedVersion) {
      throw new ContentError('This item changed in another session. Reload the latest record before changing visibility.', 409)
    }

    const existing = toRecord(row)
    if (status === 'published') {
      if (existing.component === 'success-story' && !String(existing.values.image || '').trim()) {
        throw new ContentError('Add an approved image before publishing this Success Story. The landing gallery requires an image for every card.', 400, 'image')
      }
      const routeParent = FIXED_CONTENT_PARENT[existing.component] || existing.values.routeParent || getDefaultContentParent(existing.component)
      await assertPublicRouteAvailable(existing.component, existing.slug, routeParent, id, execute)
      await ensureCollectionSection(routeParent, existing.component, execute)
    }

    const fixedParent = FIXED_CONTENT_PARENT[existing.component]
    const routeParent = fixedParent || String(existing.values.routeParent || row.route_parent || getDefaultContentParent(existing.component))
    const currentAttributes = asRecord(row.attributes) ?? {}
    const nextAttributes: JsonObject = {
      ...currentAttributes,
      routeParent,
      ...(fixedParent ? { detailType: existing.component, detailPath: `${fixedParent}/${existing.slug}` } : {}),
    }
    return execute(sql`
      UPDATE cms_content_items
      SET status = ${status}, route_parent = ${routeParent}, attributes = ${JSON.stringify(nextAttributes)},
        updated_at = GREATEST(UTC_TIMESTAMP(3), DATE_ADD(updated_at, INTERVAL 1000 MICROSECOND))
      WHERE site_id = ${siteId} AND id = ${id} RETURNING *`)
  })
  const saved = result.rows[0] as Row | undefined
  if (!saved) throw new ContentError('This item could not be updated. Reload and try again.', 409)
  touch()
  return toRecord(saved)
}

export async function deleteItem(id: number, expectedUpdatedAt?: string) {
  await ensureCmsSchema()
  if (!expectedUpdatedAt) throw new ContentError('Reload this item before deleting it so the CMS can protect changes made in another session.', 409)
  const siteId = await getActiveCmsSiteId()
  const ppgTypes = sql.join(PPG_CONTENT_COMPONENTS.map((key) => sql`${key}`), sql`, `)
  await withDbTransaction(async (execute) => {
    const locked = await execute(sql`SELECT updated_at FROM cms_content_items WHERE site_id = ${siteId} AND id = ${id} AND component IN (${ppgTypes}) LIMIT 1 FOR UPDATE`)
    const row = locked.rows[0] as Row | undefined
    if (!row) throw new ContentError('This item no longer exists.', 404)
    const actualVersion = dbTimestampMs(row.updated_at)
    const expectedVersion = dbTimestampMs(expectedUpdatedAt)
    if (!Number.isFinite(actualVersion) || !Number.isFinite(expectedVersion) || actualVersion !== expectedVersion) {
      throw new ContentError('This item changed in another session. Reload the latest record before deleting it.', 409)
    }
    const deleted = await execute(sql`DELETE FROM cms_content_items WHERE site_id = ${siteId} AND id = ${id} AND component IN (${ppgTypes}) RETURNING id`)
    if (!deleted.rows.length) throw new ContentError('This item could not be deleted. Reload and try again.', 409)
  })
  touch()
}

/** Hide a set of CMS records in one database statement. IDs are deduplicated so
 * repeated selections cannot inflate the result or cause duplicate work. */
export async function hideItems(ids: number[]): Promise<ContentRecord[]> {
  await ensureCmsSchema()
  const uniqueIds = [...new Set(ids)]
  if (!uniqueIds.length) return []
  const idList = sql.join(uniqueIds.map((id) => sql`${id}`), sql`, `)
  const siteId = await getActiveCmsSiteId()
  const ppgTypes = sql.join(PPG_CONTENT_COMPONENTS.map((key) => sql`${key}`), sql`, `)
  const result = await withDbRetry(() => database().execute(sql`
    UPDATE cms_content_items
    SET status = 'hidden', updated_at = GREATEST(UTC_TIMESTAMP(3), DATE_ADD(updated_at, INTERVAL 1000 MICROSECOND))
    WHERE site_id = ${siteId} AND component IN (${ppgTypes}) AND id IN (${idList}) AND status <> 'hidden'
    RETURNING *
  `))
  const hiddenItems = (result.rows as Row[]).map(toRecord)
  if (hiddenItems.length) touch()
  return hiddenItems
}

/** Permanently delete a set of CMS records in one database statement. */
export async function deleteItems(ids: number[]): Promise<number[]> {
  await ensureCmsSchema()
  const uniqueIds = [...new Set(ids)]
  if (!uniqueIds.length) return []
  const idList = sql.join(uniqueIds.map((id) => sql`${id}`), sql`, `)
  const siteId = await getActiveCmsSiteId()
  const ppgTypes = sql.join(PPG_CONTENT_COMPONENTS.map((key) => sql`${key}`), sql`, `)
  const result = await withDbRetry(() => database().execute(sql`
    DELETE FROM cms_content_items
    WHERE site_id = ${siteId} AND component IN (${ppgTypes}) AND id IN (${idList})
    RETURNING id
  `))
  const deletedIds = (result.rows as Row[]).map((row) => Number(row.id))
  if (deletedIds.length) touch()
  return deletedIds
}

const hasEnglishCopy = (value: ExternalValue) => typeof value === 'string' && /[A-Za-z]{2}/.test(value) && !/[\u0980-\u09FF]{4}/.test(value)

function toFeed(row: Row): FeedItem {
  const rec = toRecord(row)
  const v = rec.values
    const englishTitle = hasEnglishCopy(v.title_en) ? v.title_en : ''
  const englishSummary = hasEnglishCopy(v.summary_en) ? v.summary_en : (hasEnglishCopy(v.body_en) ? v.body_en : '')
  const banglaTitle = v.title_bn || v.title_en || englishTitle
  const banglaSummary = v.summary_bn || v.body_bn || v.summary_en || englishSummary
  // Card images must come from a CMS-managed media selection. The structural
  // seed catalogue may keep old illustration paths in image_src for data migration,
  // but those are not public card media unless an editor saved them in the CMS.
  const imageWasSelectedInCms = Boolean(v.image) && (String(v.imageManaged || '').toLowerCase() === 'true' || !v.seedSource)
  const image = imageWasSelectedInCms ? String(v.image) : undefined
  const routeParent = FIXED_CONTENT_PARENT[rec.component] || String(v.routeParent || getDefaultContentParent(rec.component))
  const href = buildContentRoute(routeParent, rec.slug)
  const metadata: Array<{ label: string; value: string }> = []
  const addMetadata = (label: string, value: unknown) => {
    const clean = String(value ?? '').trim()
    if (clean) metadata.push({ label, value: clean })
  }
  if (rec.component === 'service') {
    addMetadata('Service number', v.number)
    addMetadata('SIC code', v.sicCode)
  } else if (rec.component === 'project') {
    addMetadata('Partner', v.partner)
    addMetadata('Participants', v.participants)
    addMetadata('End date', v.endDate)
  } else if (rec.component === 'team') {
    addMetadata('Role', v.role_en || v.role_bn)
    addMetadata('Team', v.group)
  } else if (rec.component === 'operation') {
    String(v.steps || '').split('\n').map((step) => step.trim()).filter(Boolean).slice(0, 3).forEach((step, index) => addMetadata(`Step ${index + 1}`, step))
  } else if (rec.component === 'partner-agency') {
    addMetadata('Partner type', v.partnerType_en || v.partnerType_bn)
  } else if (rec.component === 'health-service') {
    addMetadata('Service type', v.serviceType_en || v.serviceType_bn)
    addMetadata('Availability', v.availability_en || v.availability_bn)
  } else if (rec.component === 'loan-product') {
    addMetadata('Service category', v.category_en || v.category_bn)
    addMetadata('Scope', v.terms_en || v.terms_bn)
  }
  return { id: rec.id, component: rec.component, slug: rec.slug, title: { en: englishTitle, bn: banglaTitle }, summary: { en: englishSummary, bn: banglaSummary }, image, date: rec.publishedAt, href, deadline: v.deadline || undefined, projectStatus: v.projectStatus || undefined, location: (v.location_en || v.location_bn) ? { en: v.location_en || '', bn: v.location_bn || v.location_en || '' } : undefined, employmentType: v.employmentType || undefined, vacancies: v.vacancies || undefined, salary: v.salary || undefined, attachment: v.file || undefined, category: (v.category_en || v.category_bn) ? { en: v.category_en || '', bn: v.category_bn || v.category_en || '' } : undefined, metricValue: v.value || undefined, icon: v.icon || undefined, illustration: v.illustration || undefined, metadata: metadata.length ? metadata : undefined }
}

/** Published items of the given components, newest first. Used by public pages (server side). */
export async function getPublishedFeed(components: ContentComponent[], limit = 60, parentPath?: string, recordIds?: number[]): Promise<FeedItem[]> {
  const allowed = components.filter(isPpgContentComponent)
  if (!allowed.length) return []
  const selectedIds = recordIds?.filter((id) => Number.isSafeInteger(id) && id > 0)
  if (recordIds !== undefined && !selectedIds?.length) return []
  const fixedContentParent = allowed.length === 1 ? FIXED_CONTENT_PARENT[allowed[0]] : undefined
  const detailParent = parentPath
    ? (fixedContentParent || (parentPath === DEFAULT_CONTENT_PARENT.news ? (FIXED_CONTENT_PARENT.news || '/news')
      : parentPath === DEFAULT_CONTENT_PARENT['success-story'] ? (FIXED_CONTENT_PARENT['success-story'] || '/community/case-studies')
      : parentPath))
    : ''
  if (!db) throw new Error('DATABASE_URL is not configured; published CMS content requires MySQL.')
  await ensureCmsSchema()
  const list = sql.join(allowed.map((c) => sql`${c}`), sql`, `)
  const siteId = await getActiveCmsSiteId()
  const r = await withDbRetry(() => database().execute(sql`
      SELECT * FROM cms_content_items WHERE site_id = ${siteId} AND status = 'published' AND component IN (${list})
        ${selectedIds !== undefined ? sql`AND id IN (${sql.join(selectedIds.map((id) => sql`${id}`), sql`, `)})` : sql``}
        ${selectedIds === undefined && parentPath ? sql`AND route_parent = ${detailParent}` : sql``}
        AND (component <> 'job' OR attributes->>'deadline' IS NULL OR DATE(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.deadline'))) >= CURRENT_DATE)
      ORDER BY
        CASE WHEN COALESCE(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.displayOrder')), '') REGEXP '^[0-9]{1,6}$' THEN 0 ELSE 1 END ASC,
        CASE WHEN COALESCE(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.displayOrder')), '') REGEXP '^[0-9]{1,6}$' THEN CAST(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.displayOrder')) AS SIGNED) ELSE 0 END ASC,
        published_at DESC, sort_order ASC, id DESC LIMIT ${limit}`))
  return (r.rows as Row[]).map(toFeed)
}


const LEGACY_LOAN_PATHS = new Set<string>()
const ROUTED_DETAIL_COMPONENTS: Array<{ prefix: string; component: ContentComponent }> = [
  { prefix: '/services/', component: 'service' },
  { prefix: '/community/', component: 'project' },
  { prefix: '/news/', component: 'news' },
  { prefix: '/community/case-studies/', component: 'success-story' },
  { prefix: '/about/service-approach/', component: 'operation' },
  { prefix: '/about/team/', component: 'team' },
  { prefix: '/about/impact/', component: 'stat' },
  { prefix: '/resources/', component: 'report' },
  { prefix: '/notices/', component: 'notice' },
  { prefix: '/careers/', component: 'job' },
]

function buildContentDetailPage(row: Row, normalized: string, pathSlug: string): PageData {
  const attributes = asRecord(row.attributes) ?? {}
  const title: Bilingual = { en: String(row.title_en || ''), bn: String(row.title_bn || row.title_en || '') }
  const summary: Bilingual = { en: String(row.summary_en || ''), bn: String(row.summary_bn || row.summary_en || '') }
  const bodyEn = String(row.body_en || '').trim() || summary.en
  const bodyBn = String(row.body_bn || '').trim() || summary.bn
  const englishParagraphs = bodyEn.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
  const banglaParagraphs = bodyBn.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
  const count = Math.max(englishParagraphs.length, banglaParagraphs.length, 1)
  const body: Bilingual[] = Array.from({ length: count }, (_, index) => ({
    en: englishParagraphs[index] || englishParagraphs[englishParagraphs.length - 1] || summary.en,
    bn: banglaParagraphs[index] || banglaParagraphs[banglaParagraphs.length - 1] || summary.bn,
  }))
  const imageSrc = storedImageSource(row, attributes)
  const imageManagedValue = String(attributes.imageManaged ?? '').toLowerCase()
  const cmsMediaManaged = Boolean(imageSrc) && !isSeedCatalogueImage(row, attributes) && (imageManagedValue === 'true' || !attributes.seedSource)
  const locationEn = String(attributes.location_en || attributes.location || '')
  const locationBn = String(attributes.location_bn || attributes.location_en || attributes.location || '')
  return {
    slug: normalized,
    contentComponent: row.component as ContentComponent,
    contentSlug: String(row.slug || pathSlug),
    cmsMediaManaged,
    jobDetails: row.component === 'job' ? {
      ...(locationEn || locationBn ? { location: { en: locationEn, bn: locationBn } } : {}),
      ...(attributes.employmentType ? { employmentType: String(attributes.employmentType) } : {}),
      ...(attributes.vacancies ? { vacancies: String(attributes.vacancies) } : {}),
      ...(attributes.salary ? { salary: String(attributes.salary) } : {}),
      ...(attributes.deadline ? { deadline: String(attributes.deadline) } : {}),
      ...(attributes.file || attributes.attachment ? { attachmentUrl: String(attributes.file || attributes.attachment) } : {}),
      postedAt: isoDate(row.published_at),
    } : undefined,
    title,
    typography: normalizeCmsTypography(attributes.typography),
    subtitle: summary.en || summary.bn ? summary : undefined,
    heroImage: cmsMediaManaged ? imageSrc : undefined,
    metaDescription: summary.en || summary.bn ? summary : undefined,
    status: 'published',
    sections: [{ type: 'richText', heading: title, body, image: cmsMediaManaged ? { src: imageSrc, alt: title } : undefined }],
  }
}

/**
 * Resolve detail routes from published CMS records. `handled` also distinguishes a
 * missing/hidden CMS record from a normal static page, so stale seeded page snapshots
 * can never make a deleted or hidden article appear publicly.
 */
export async function getPublishedContentDetailPage(path: string): Promise<{ handled: boolean; page: PageData | null }> {
  const normalized = path.length > 1 ? path.replace(/\/$/, '') : path
  const routedCandidate = ROUTED_DETAIL_COMPONENTS.find(({ prefix }) => normalized.startsWith(prefix) && normalized.slice(prefix.length).length > 0 && !normalized.slice(prefix.length).includes('/'))
  let routed = routedCandidate
  const legacyLoan = LEGACY_LOAN_PATHS.has(normalized)
  const segments = normalized.split('/').filter(Boolean)
  let allowedComponents: ContentComponent[] = []
  let genericRoute = false
  let pathSlug = routed ? normalized.slice(routed.prefix.length) : ''

  if (!db) throw new Error('DATABASE_URL is not configured; CMS detail routes require MySQL.')
  await ensureCmsSchema()
  const siteId = await getActiveCmsSiteId()
  if (routedCandidate) {
      // If the route itself is a menu/submenu, render the page represented by that
      // navigation entry; detail handlers must not shadow it just because a content
      // collection uses the same prefix.
      const exactPage = await withDbRetry(() => database().execute(sql`SELECT slug FROM pages WHERE site_id = ${siteId} AND slug = ${normalized} LIMIT 1`))
      const exactMenu = await withDbRetry(() => database().execute(sql`SELECT href FROM nav_items WHERE site_id = ${siteId} AND href = ${normalized} AND COALESCE(menu_type, 'page') = 'page' LIMIT 1`))
      if (exactPage.rows.length || exactMenu.rows.length) {
        routed = undefined
        pathSlug = ''
      }
    }

    // Generic CMS content details inherit the route of the page whose contentFeed
    // displays them: /item, /menu/item, or /menu/submenu/item. A feed is deliberately
    // limited to one content component so a route can never ambiguously represent types.
    if (!routed && !legacyLoan && segments.length >= 1) {
      const itemSlug = segments[segments.length - 1]
      const parentPath = getContentRouteParent(normalized)
      const parentResult = await withDbRetry(() => database().execute(sql`
        SELECT render_cache FROM pages WHERE site_id = ${siteId} AND slug = ${parentPath} AND status = 'published' LIMIT 1
      `))
      const parentRow = parentResult.rows[0] as Row | undefined
      const parentPage = asRecord(parentRow?.render_cache)
      const sectionList = Array.isArray(parentPage?.sections) ? parentPage!.sections as JsonObject[] : []
      allowedComponents = Array.from(new Set(sectionList.flatMap((section) => {
        const feedComponent = section?.type === 'contentFeed' && Array.isArray(section.components) ? section.components[0] : undefined
        const rawCollection = section?.contentCollection
        const collection = rawCollection && typeof rawCollection === 'object' && !Array.isArray(rawCollection)
          ? rawCollection as JsonObject
          : undefined
        const collectionComponent = collection?.enabled === true ? collection.component : undefined
        return [feedComponent, collectionComponent].filter((component): component is ContentComponent => isPpgContentComponent(component))
      })))

      // Career posts are a first-class CMS listing even in older saved page snapshots
      // that predate the contentFeed section configuration.
      if (parentPath === '/careers' || parentPath === '/job-circular' || parentPath === '/career-job') {
        allowedComponents = Array.from(new Set([...allowedComponents, 'job']))
      }
      if (allowedComponents.length) {
        // An actual page/menu route always wins over a colliding content slug. The
        // administrator should use unique public slugs when adding landing-page content.
        const exactPage = await withDbRetry(() => database().execute(sql`
          SELECT slug FROM pages WHERE site_id = ${siteId} AND slug = ${normalized} LIMIT 1
        `))
        const exactMenu = await withDbRetry(() => database().execute(sql`
          SELECT href FROM nav_items WHERE site_id = ${siteId} AND href = ${normalized} AND COALESCE(menu_type, 'page') = 'page' LIMIT 1
        `))
        genericRoute = !exactPage.rows.length && !exactMenu.rows.length
        if (genericRoute) pathSlug = itemSlug
      }
    }

    if (!routed && !legacyLoan && !genericRoute) return { handled: false, page: null }

    let result
    if (genericRoute) {
      const components = sql.join(allowedComponents.map((component) => sql`${component}`), sql`, `)
      result = await withDbRetry(() => database().execute(sql`
        SELECT * FROM cms_content_items
        WHERE site_id = ${siteId} AND slug = ${pathSlug} AND component IN (${components}) AND status = 'published'
          AND route_parent = ${getContentRouteParent(normalized)}
          AND (component <> 'job' OR attributes->>'deadline' IS NULL OR DATE(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.deadline'))) >= CURRENT_DATE)
        ORDER BY id DESC LIMIT 2
      `))
    } else {
      const routeParent = getContentRouteParent(normalized)
      result = await withDbRetry(() => database().execute(sql`
        SELECT * FROM cms_content_items
        WHERE site_id = ${siteId} AND status = 'published' AND (
          (attributes->>'detailPath' = ${normalized})
          OR (${routed ? sql`component = ${routed.component} AND slug = ${pathSlug}
            AND route_parent = ${routeParent}` : sql`FALSE`})
        )
          AND (component <> 'job' OR attributes->>'deadline' IS NULL OR DATE(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.deadline'))) >= CURRENT_DATE)
        ORDER BY CASE WHEN attributes->>'detailPath' = ${normalized} THEN 0 ELSE 1 END, id DESC
        LIMIT 1
      `))
    }
    const resultRows = result.rows as Row[]
    const row = resultRows[0]
    if (genericRoute && resultRows.some((candidate) => candidate.component !== row?.component)) {
      console.error('Ambiguous CMS detail slug across content collections', { path: normalized, slug: pathSlug })
      return { handled: true, page: null }
    }
    if (!row || row.status !== 'published') return { handled: true, page: null }

    return { handled: true, page: buildContentDetailPage(row, normalized, pathSlug) }

}

/** Published CMS news items for the homepage News rail. Case Studies are excluded. */
export async function getPublishedFieldNews(limit = 12): Promise<FeedItem[]> {
  if (!db) throw new Error('DATABASE_URL is not configured; published news requires MySQL.')
  await ensureCmsSchema()
  const safeLimit = Math.max(2, Math.min(30, Math.trunc(limit) || 12))
  const siteId = await getActiveCmsSiteId()
  const r = await withDbRetry(() => database().execute(sql`
      SELECT * FROM cms_content_items
      WHERE site_id = ${siteId} AND status = 'published'
        AND component = 'news'
        AND route_parent = '/news'
      ORDER BY
        CASE WHEN COALESCE(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.displayOrder')), '') REGEXP '^[0-9]{1,6}$' THEN 0 ELSE 1 END ASC,
        CASE WHEN COALESCE(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.displayOrder')), '') REGEXP '^[0-9]{1,6}$' THEN CAST(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.displayOrder')) AS SIGNED) ELSE 0 END ASC,
        published_at DESC, sort_order ASC, id DESC
      LIMIT ${safeLimit}
    `))
  return (r.rows as Row[]).map((row) => ({ ...toFeed(row), href: `/news/${String(row.slug || '')}` }))
}

/** News = projects + notices + reports + job posts, sorted by date. */
export const getNewsFeed = (limit = 60) => getPublishedFeed(NEWS_COMPONENTS, limit)
