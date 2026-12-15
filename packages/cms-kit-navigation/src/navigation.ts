import 'server-only'
import type { ExternalValue, JsonObject } from '@cms-kit/core/types/json'
import { sql } from 'drizzle-orm'
import { revalidatePath, revalidateTag } from 'next/cache'
import { db, withDbRetry, withDbTransaction, type CmsDbExecutor } from '@cms-kit/core/server/db'
import { getNavigationHooks } from './hooks.js'
import type { CmsTypography, PageData, PageSection, Section } from '@cms-kit/core/types/entityType'
import type { NavigationMenuWriteInput, NavigationMenuUpdateInput, NavigationMoveNode as MoveNode } from './types.js'
export type { MoveNode }
export type { MenuType, SectionButtonType } from './types.js'
import { CONTENT_COLLECTION_ROUTES } from '@cms-kit/core/content/components'
import { ensureCmsSchema } from '@cms-kit/core/server/ensureSchema'
import { canonicalizeCmsRoute, getContentRouteParent, LEGACY_ROUTE_ALIASES } from '@cms-kit/core/content/routes'
import { parseRenderedComponents, RENDERED_COMPONENT_TYPES } from '@cms-kit/core/content/rendered-components'
import { supportsLocationMap } from '@cms-kit/core/content/locationMap'
export { RENDERED_COMPONENT_TYPES } from '@cms-kit/core/content/rendered-components'

type Row = Record<string, unknown>
import type { MenuType, SectionButtonType } from './types.js'
export type NavNode = { id: number; version: number; updatedAt: string; parentId?: number | null; labelEn: string; labelBn: string; slug: string; visible: boolean; isLandingPage?: boolean; renderedComponents: Section['type'][]; menuType: MenuType; sectionCount: number; sectionContentType: Section['type']; sectionButtonType: SectionButtonType; typography?: CmsTypography; children: NavNode[] }
export type NavGroupTree = { id: number; key: string; labelEn: string; labelBn: string; landingId: number; items: NavNode[] }
export class NavError extends Error { constructor(message: string, public status = 400) { super(message) } }

// One navigation tree: Home is fixed and all descendant levels are editable.
const SLUG = /^\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/
const RESERVED = /^\/(admin|api|bn|_next|search|unsubscribe|home)(\/|$)/
const SECTION_TYPES: Section['type'][] = ['richText', 'stats', 'cards', 'gallery', 'timeline', 'diagram', 'table', 'video', 'cta', 'noticeList', 'contact', 'carousel', 'contentFeed', 'reports']
const BUTTON_TYPES: SectionButtonType[] = ['none', 'primary', 'secondary', 'both']
const database = () => { if (!db) throw new NavError('DATABASE_URL is not configured', 503); return db }
const run = (q: ReturnType<typeof sql>) => withDbRetry(() => database().execute(q))

/**
 * Normalize legacy multi-group data into one navigation tree. Home is the only
 * root; all previous group records are merged into the primary navigation.
 * The explicit hierarchy itself is installed by migration 0016.
 */
async function ensureLandingRootHierarchy() {
  await run(sql`INSERT INTO nav_groups (\`key\`, label_en, label_bn, sort_order)
    VALUES ('primary', 'Site Navigation', '', 0)
    ON DUPLICATE KEY UPDATE \`key\` = VALUES(\`key\`)`)
  const primary = (await run(sql`SELECT id FROM nav_groups WHERE \`key\` = 'primary' LIMIT 1`)).rows[0] as Row | undefined
  if (!primary) throw new NavError('The single navigation tree could not be initialized.', 503)
  const primaryId = Number(primary.id)

  let landing = (await run(sql`SELECT id FROM nav_items WHERE href = '/' AND COALESCE(menu_type, 'page') = 'page' ORDER BY CASE WHEN group_id = ${primaryId} THEN 0 ELSE 1 END, id LIMIT 1`)).rows[0] as Row | undefined
  if (!landing) {
    const inserted = await run(sql`INSERT INTO nav_items (group_id, parent_id, label_en, label_bn, href, menu_type, sort_order, is_visible)
      VALUES (${primaryId}, NULL, 'Home', '', '/', 'page', 0, true) RETURNING id`)
    landing = inserted.rows[0] as Row
  }
  const landingId = Number(landing.id)

  const duplicateHomes = (await run(sql`SELECT id FROM nav_items WHERE href = '/' AND id <> ${landingId} ORDER BY id`)).rows as Row[]
  for (const duplicate of duplicateHomes) {
    const duplicateId = Number(duplicate.id)
    await run(sql`UPDATE nav_items SET parent_id = ${landingId} WHERE parent_id = ${duplicateId}`)
    await run(sql`DELETE FROM nav_items WHERE id = ${duplicateId}`)
  }

  await run(sql`UPDATE nav_items SET group_id = ${primaryId} WHERE group_id <> ${primaryId}`)
  await run(sql`UPDATE nav_items SET parent_id = ${landingId} WHERE parent_id IS NULL AND id <> ${landingId}`)
  await run(sql`UPDATE nav_items SET group_id = ${primaryId}, parent_id = NULL, sort_order = 0, is_visible = true, label_en = 'Home', label_bn = '' WHERE id = ${landingId}`)
  await run(sql`DELETE FROM nav_groups WHERE id <> ${primaryId}`)
  return landingId
}

const refresh = () => {
  revalidatePath('/', 'layout')
  revalidatePath('/api/navigation')
  revalidatePath('/api/site')
  revalidateTag('site-content', 'max')
  revalidateTag('site-navigation', 'max')
}

export function normalizeSlug(input: string) {
  const rawSlug = '/' + input.trim().toLowerCase().replace(/^\/+|\/+$/g, '')
  const slug = canonicalizeCmsRoute(rawSlug)
  if (!SLUG.test(slug) || RESERVED.test(slug) || slug.length > 160) throw new NavError('Slug must look like /our-work using lowercase letters, numbers and hyphens, and cannot use a reserved path.')
  return slug
}

function normalizeMenuHref(input: string, menuType: MenuType) {
  if (menuType === 'folder') return ''
  if (menuType === 'external') {
    let url: URL
    try { url = new URL(input.trim()) } catch { throw new NavError('Enter a valid absolute external URL, beginning with https://.') }
    if (!['https:', 'http:'].includes(url.protocol)) throw new NavError('External menus must use http:// or https:// URLs.')
    return url.toString()
  }
  return normalizeSlug(input)
}

/** Menu routes are explicit page paths, not values inferred from their menu parent. */
function normalizeStoredMenuHref(input: string, menuType: MenuType) {
  const normalized = normalizeMenuHref(input, menuType)
  // Navigation stores the canonical public route. Legacy aliases remain valid
  // router redirects but must never become duplicate CMS page records.
  return menuType === 'page' ? canonicalizeCmsRoute(normalized) : normalized
}

async function pruneLegacyPageAliases(canonicalSlug: string, execute: CmsDbExecutor = run) {
  if (!canonicalSlug || canonicalSlug === '/') return
  const aliases = Object.keys(LEGACY_ROUTE_ALIASES).filter((alias) => canonicalizeCmsRoute(alias) === canonicalSlug && alias !== canonicalSlug)
  if (!aliases.length) return
  // Never delete a legacy document unless its canonical replacement exists.
  // This guard protects content when an older database only has the alias row.
  const canonical = await execute(sql`SELECT slug FROM pages WHERE slug = ${canonicalSlug} AND render_cache IS NOT NULL LIMIT 1`)
  if (!canonical.rows.length) return
  const list = sql.join(aliases.map((alias) => sql`${alias}`), sql`, `)
  await execute(sql`DELETE FROM pages WHERE slug IN (${list})`)
}
function cleanSectionCount(value: ExternalValue) {
  const count = Number(value)
  if (!Number.isInteger(count) || count < 1 || count > 12) throw new NavError('Choose between 1 and 12 page sections.')
  return count
}
function cleanSectionType(value: ExternalValue): Section['type'] {
  if (typeof value === 'string' && SECTION_TYPES.includes(value as Section['type'])) return value as Section['type']
  throw new NavError('Select a valid section content type.')
}
function cleanButtonType(value: ExternalValue): SectionButtonType {
  if (typeof value === 'string' && BUTTON_TYPES.includes(value as SectionButtonType)) return value as SectionButtonType
  return 'none'
}

function defaultSection(type: Section['type'], titleEn: string, titleBn: string, slug: string, buttonType: SectionButtonType, index = 0): PageSection {
  const heading = { en: index ? `${titleEn} — section ${index + 1}` : titleEn, bn: index ? `${titleEn} — section ${index + 1}` : titleBn }
  const blank = { en: '', bn: '' }
  const section: Record<string, unknown> = (() => {
    switch (type) {
      case 'richText': return { type, heading, body: [{ ...blank }] }
      case 'stats': return { type, items: [] }
      case 'cards': return { type, heading, items: [], columns: 3 }
      case 'gallery': return { type, heading, items: [], columns: 3 }
      case 'timeline': return { type, heading, variant: 'list', items: [] }
      case 'diagram': return { type, heading, body: blank, variant: 'impact' }
      case 'table': return { type, heading, headers: [], rows: [] }
      case 'video': return { type, heading, body: blank, poster: '', embedUrl: '', sourceUrl: '' }
      case 'cta': return { type, heading, body: blank, primary: { label: { en: 'Learn more', bn: 'Learn more' }, href: '/contact' }, secondary: { label: { en: 'Contact us', bn: 'Contact us' }, href: '/contact' } }
      case 'noticeList': return { type, heading, items: [] }
      case 'contact': return { type, heading, address: blank, phones: [], emails: [], locations: [] }
      case 'donation': return { type, heading, body: blank }
      case 'carousel': return { type, heading, items: [], presentation: 'collection' }
      case 'contentFeed': return { type, heading, components: ['project'], items: [], columns: 3 }
      case 'reports': return { type, heading, items: [] }
      default: return { type: 'richText', heading, body: [{ ...blank }] }
    }
  })()
  section.visible = true
  section.sectionId = `section-${slug.replace(/[^a-z0-9]+/gi, '-')}-${index + 1}`
  const defaultContentComponent = type === 'stats' ? 'stat' : type === 'reports' ? 'report' : type === 'noticeList' ? 'notice' : type === 'carousel' || type === 'contentFeed' ? 'news' : 'project'
  const defaultLayout = type === 'carousel' ? 'carousel' : type === 'gallery' ? 'masonry' : type === 'cards' || type === 'contentFeed' || type === 'stats' ? 'grid' : 'list'
  section.contentCollection = { enabled: type === 'contentFeed', component: defaultContentComponent, maxItems: type === 'cta' || type === 'donation' ? 1 : 12, layout: defaultLayout, columns: 3, gap: 24, viewportItems: 3, ...(type === 'contentFeed' ? { showSearch: true, showCategoryFilter: true, showYearFilter: true } : {}) }
  section.buttonConfig = buttonType === 'none' ? { visible: false, mode: 'primary', label: { en: 'Learn more', bn: 'Learn more' }, href: '/contact', action: 'route' } : {
    visible: true, mode: buttonType === 'both' ? 'both' : buttonType, label: { en: 'Learn more', bn: 'Learn more' }, secondaryLabel: { en: 'Contact us', bn: 'Contact us' }, href: '/contact', secondaryHref: '/contact', action: 'route',
  }
  if (section.type === 'cta') {
    if (buttonType === 'none') section.secondary = undefined
    else if (buttonType === 'primary') section.secondary = undefined
    else if (buttonType === 'secondary') section.primary = undefined
  }
  return section as PageSection
}

function checkRenderedComponents(value: ExternalValue): Section['type'][] {
  const list = Array.isArray(value) ? value : []
  const parsed = Array.from(new Set(list.filter((v): v is Section['type'] => typeof v === 'string' && RENDERED_COMPONENT_TYPES.includes(v as Section['type']))))
  if (!parsed.length) throw new NavError('Select at least one rendered component for this page.')
  return parsed
}

async function getNavigationTreeFromDatabase(): Promise<NavGroupTree[]> {
  await ensureCmsSchema()
  const landingId = await ensureLandingRootHierarchy()
  const rows = (await run(sql`
    SELECT g.id AS gid, g.\`key\`, g.label_en AS g_en, g.label_bn AS g_bn,
           i.id, i.version, i.updated_at, i.parent_id, i.label_en, i.label_bn, i.href, i.sort_order, i.content_types, i.menu_type, i.is_visible, i.typography,
           COALESCE(CASE WHEN JSON_TYPE(JSON_EXTRACT(p.render_cache, '$.sections')) = 'ARRAY' THEN JSON_LENGTH(JSON_EXTRACT(p.render_cache, '$.sections')) END, i.section_count, 1) AS actual_section_count,
           COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.render_cache, '$.sections[0].type')), i.section_content_type, 'richText') AS actual_section_content_type,
           CASE WHEN JSON_EXTRACT(p.render_cache, '$.sections[0].buttonConfig') IS NOT NULL
             THEN CASE WHEN COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.render_cache, '$.sections[0].buttonConfig.visible')) IN ('true', '1'), 0)
               THEN COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.render_cache, '$.sections[0].buttonConfig.mode')), 'primary') ELSE 'none' END
             WHEN JSON_UNQUOTE(JSON_EXTRACT(p.render_cache, '$.sections[0].type')) = 'cta' AND JSON_EXTRACT(p.render_cache, '$.sections[0].secondary') IS NOT NULL THEN 'both'
             WHEN JSON_UNQUOTE(JSON_EXTRACT(p.render_cache, '$.sections[0].type')) = 'cta' AND JSON_EXTRACT(p.render_cache, '$.sections[0].primary') IS NOT NULL THEN 'primary'
             ELSE COALESCE(i.section_button_type, 'none') END AS actual_section_button_type
    FROM nav_groups g
    LEFT JOIN nav_items i ON i.group_id = g.id
    LEFT JOIN pages p ON p.slug = i.href AND COALESCE(i.menu_type, 'page') = 'page'
    WHERE g.\`key\` = 'primary'
    ORDER BY (i.parent_id IS NOT NULL), i.sort_order, i.id`)).rows as Row[]
  const primary = rows[0]
  if (!primary) throw new NavError('The Site Navigation tree is empty. Run database migration 0016 and seed the requested routes.', 409)
  const flat = rows.filter((row) => row.id != null)
  const build = (parent: number | null): NavNode[] => flat
    .filter((row) => (row.parent_id == null ? parent === null : Number(row.parent_id) === parent))
    .map((row) => ({
      id: Number(row.id),
      version: Number(row.version || 1),
      updatedAt: String(row.updated_at || ''),
      parentId: row.parent_id == null ? null : Number(row.parent_id),
      labelEn: String(row.label_en),
      labelBn: String(row.label_bn || ''),
      slug: String(row.href || ''),
      visible: row.is_visible !== false,
      isLandingPage: String(row.href) === '/' && row.menu_type !== 'folder',
      renderedComponents: parseRenderedComponents(row.content_types),
      menuType: (['external', 'folder'].includes(String(row.menu_type)) ? row.menu_type : 'page') as MenuType,
      sectionCount: Math.max(1, Math.min(12, Number(row.actual_section_count || row.section_count || 1))),
      sectionContentType: (SECTION_TYPES.includes(row.actual_section_content_type as Section['type']) ? row.actual_section_content_type : 'richText') as Section['type'],
      sectionButtonType: (BUTTON_TYPES.includes(row.actual_section_button_type as SectionButtonType) ? row.actual_section_button_type : 'none') as SectionButtonType,
      typography: row.typography && typeof row.typography === 'object' ? row.typography as CmsTypography : undefined,
      children: build(Number(row.id)),
    }))
  return [{ id: Number(primary.gid), key: 'primary', labelEn: 'Site Navigation', labelBn: 'Site Navigation', landingId, items: build(null) }]
}


export async function getNavigationTree(): Promise<NavGroupTree[]> {
  if (!db) throw new NavError('DATABASE_URL is not configured. Navigation is available only from the MySQL database.', 503)
  return getNavigationTreeFromDatabase()
}
export async function setMenuVisibility(id: number, visible: boolean, expectedVersion: number) {
  await ensureCmsSchema()
  await ensureLandingRootHierarchy()
  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) throw new NavError('Reload navigation before changing visibility.', 409)
  const result = await withDbTransaction(async (execute) => {
    const locked = await execute(sql`SELECT id, href, version, is_visible FROM nav_items WHERE id = ${id} LIMIT 1 FOR UPDATE`)
    const current = locked.rows[0] as Row | undefined
    if (!current) throw new NavError('Menu not found.', 404)
    if (Number(current.version || 1) !== expectedVersion) throw new NavError('This menu changed in another session. Reload the latest navigation before changing visibility.', 409)
    if (String(current.href) === '/') throw new NavError('Landing is fixed and cannot be hidden from navigation.', 409)
    return execute(sql`UPDATE nav_items SET is_visible = ${visible}, version = version + 1, updated_at = UTC_TIMESTAMP(3) WHERE id = ${id} RETURNING id, is_visible, version, updated_at`)
  })
  if (!result.rows[0]) throw new NavError('Menu not found.', 404)
  refresh()
  const row = result.rows[0] as Row
  return { id, visible: Boolean(row.is_visible), version: Number(row.version), updatedAt: String(row.updated_at || '') }
}

export async function setMenuVisibilityBySlug(slug: string, visible: boolean) {
  await ensureCmsSchema()
  await ensureLandingRootHierarchy()
  const canonicalSlug = canonicalizeCmsRoute(slug)
  if (canonicalSlug === '/') throw new NavError('Landing page navigation is fixed.', 409)
  const aliases = Object.keys(LEGACY_ROUTE_ALIASES).filter((alias) => canonicalizeCmsRoute(alias) === canonicalSlug)
  const candidates = Array.from(new Set([slug, canonicalSlug, ...aliases])).filter(Boolean)
  const hrefs = sql.join(candidates.map((candidate) => sql`${candidate}`), sql`, `)
  const result = await run(sql`UPDATE nav_items SET is_visible = ${visible}, version = version + 1, updated_at = UTC_TIMESTAMP(3)
    WHERE COALESCE(menu_type, 'page') = 'page' AND href IN (${hrefs})
    RETURNING id, is_visible`)
  if (!result.rows.length) throw new NavError('This page is not connected to a navigation item. Add it to Site Navigation before changing its navigation visibility.', 404)
  const first = result.rows[0] as Row
  refresh()
  return { id: Number(first.id), visible: Boolean(first.is_visible), updated: result.rows.length }
}

async function assertSlugFree(slug: string, excludeItemId?: number, allowedExistingPageSlug?: string) {
  const nav = await run(sql`SELECT id FROM nav_items WHERE href = ${slug} ${excludeItemId ? sql`AND id <> ${excludeItemId}` : sql``} LIMIT 1`)
  if (nav.rows.length) throw new NavError(`The slug ${slug} is already used by another menu.`, 409)
  const page = await run(sql`SELECT id FROM pages WHERE slug = ${slug} LIMIT 1`)
  if (page.rows.length && slug !== allowedExistingPageSlug) throw new NavError(`A page already exists at ${slug}.`, 409)
  const segments = slug.split('/').filter(Boolean)
  if (segments.length) {
    const parentPath = getContentRouteParent(slug)
    const content = await run(sql`SELECT id FROM cms_content_items
      WHERE slug = ${segments[segments.length - 1]}
        AND COALESCE(NULLIF(attributes->>'routeParent', ''), CASE component
          WHEN 'project' THEN '/community' WHEN 'news' THEN '/news' WHEN 'enterprise' THEN '/business-profiles'
          WHEN 'partner-agency' THEN '/partners' WHEN 'health-service' THEN '/service-highlights'
          WHEN 'loan-product' THEN '/service-packages' WHEN 'product' THEN '/products-services' WHEN 'team' THEN '/about/team'
          WHEN 'notice' THEN '/notices' WHEN 'report' THEN '/resources' WHEN 'job' THEN '/careers'
          WHEN 'success-story' THEN '/community/case-studies' ELSE '/' END) = ${parentPath}
      LIMIT 1`)
    if (content.rows.length) throw new NavError(`A published or draft content item already owns ${slug}. Choose another menu slug or move the content first.`, 409)
  }
}

function menuPage(slug: string, labelEn: string, labelBn: string, base?: Partial<PageData>, settings?: { sectionCount: number; sectionContentType: Section['type']; sectionButtonType: SectionButtonType; retypeFirst?: boolean; applyButtonSetting?: boolean }): PageData {
  const count = settings?.sectionCount ?? Math.max(1, base?.sections?.length || 1)
  const contentType = settings?.sectionContentType ?? 'richText'
  const buttonType = settings?.sectionButtonType ?? 'none'
  // Navigation metadata is not an instruction to discard page-builder content.
  // Keep every existing section even when the legacy nav_items.section_count
  // column is stale or lower than the document's actual section count.
  const existing = [...(base?.sections || [])] as PageSection[]
  const sections = [...existing]
  while (sections.length < count) sections.push(defaultSection(contentType, labelEn, labelBn, slug, buttonType, sections.length))
  if (sections.length && (!existing.length || settings?.retypeFirst)) {
    const firstTitleValue = (sections[0] as JsonObject).heading
    const firstTitle = firstTitleValue && typeof firstTitleValue === 'object' && !Array.isArray(firstTitleValue)
      ? firstTitleValue as JsonObject
      : { en: labelEn, bn: labelBn }
    const rebuilt = defaultSection(contentType, String(firstTitle.en || labelEn), String(firstTitle.bn || labelBn), slug, buttonType, 0)
    rebuilt.visible = sections[0].visible !== false
    sections[0] = rebuilt
  }
  sections.forEach((section, index) => {
    section.visible ??= true
    const buttonDefaults = defaultSection(section.type, labelEn, labelBn, slug, buttonType, index).buttonConfig
    if (settings?.applyButtonSetting || section.buttonConfig == null) section.buttonConfig = buttonDefaults
  })
  return { subtitle: { en: '', bn: '' }, ...base, slug, showContactMap: supportsLocationMap(slug) && base?.showContactMap === true, title: { en: labelEn, bn: labelBn }, sections, status: 'published' } as PageData
}

type LoadedPageDocument = { sourceSlug: string; page: Partial<PageData> }

function isGeneratedPageScaffold(page: Partial<PageData>) {
  const document = page as unknown as Row
  if (document.__cmsScaffold === true) return true
  const sections = Array.isArray(document.sections) ? document.sections as unknown[] : []
  if (!sections.length) return true
  if (sections.length !== 1) return false
  const section = sections[0] && typeof sections[0] === 'object' ? sections[0] as Row : undefined
  if (!section) return false
  if (section.type === 'contentFeed' && typeof section.sectionId === 'string' && section.sectionId.startsWith('collection-')) {
    const collection = section.contentCollection && typeof section.contentCollection === 'object' ? section.contentCollection as Row : undefined
    return Array.isArray(section.items) && section.items.length === 0 && collection?.enabled === true
  }
  if (section.type === 'richText') {
    const body = Array.isArray(section.body) ? section.body : []
    return body.every((paragraph) => {
      const copy = paragraph && typeof paragraph === 'object' ? paragraph as Row : undefined
      return !String(copy?.en ?? (typeof paragraph === 'string' ? paragraph : '')).trim() && !String(copy?.bn ?? '').trim()
    })
  }
  return false
}

async function loadPageWithExecutor(execute: CmsDbExecutor, slug: string): Promise<LoadedPageDocument | undefined> {
  const canonicalSlug = canonicalizeCmsRoute(slug)
  const legacySlugs = Object.keys(LEGACY_ROUTE_ALIASES).filter((alias) => canonicalizeCmsRoute(alias) === canonicalSlug)
  const candidates = Array.from(new Set([canonicalSlug, slug, ...legacySlugs]))
  const candidateSql = sql.join(candidates.map((candidate) => sql`${candidate}`), sql`, `)
  const r = await execute(sql`SELECT slug, render_cache FROM pages WHERE slug IN (${candidateSql})
    ORDER BY CASE WHEN slug = ${canonicalSlug} THEN 0 ELSE 1 END, updated_at DESC`)
  let invalidJsonFound = false
  const documents: LoadedPageDocument[] = []
  // Examine all candidate rows. A stale canonical scaffold or NULL cache must
  // not hide a complete document still stored under a legacy route alias.
  for (const candidate of r.rows as Row[]) {
    const cache = candidate.render_cache
    let parsed: unknown = cache
    if (typeof cache === 'string' && cache.trim()) {
      try { parsed = JSON.parse(cache) } catch { invalidJsonFound = true; continue }
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue
    const page = parsed as Partial<PageData>
    if (!Array.isArray((page as unknown as Row).sections)) continue
    documents.push({ sourceSlug: String(candidate.slug || canonicalSlug), page })
  }
  // Prefer the document with actual authored content over a generated/empty
  // scaffold, even when the scaffold happens to use the canonical slug.
  const authored = documents.find((candidate) => !isGeneratedPageScaffold(candidate.page))
  if (authored) return authored
  if (documents.length) return documents[0]
  if (invalidJsonFound) throw new NavError('The existing page document contains invalid JSON. Navigation changes were not saved.', 409)
  if ((r.rows as Row[]).length) {
    throw new NavError('An existing page record has no valid Page Builder sections. It was not overwritten; repair the page in Page Builder before editing its navigation.', 409)
  }
  return undefined
}


async function loadPage(slug: string): Promise<LoadedPageDocument | undefined> {
  return loadPageWithExecutor(run, slug)
}

export async function createMenu(input: NavigationMenuWriteInput, actor: string) {
  await ensureCmsSchema()
  await ensureLandingRootHierarchy()
  const labelEn = input.labelEn.trim(); const labelBn = ''
  if (!labelEn) throw new NavError('Menu name (English) is required.')
  const group = (await run(sql`SELECT id FROM nav_groups WHERE \`key\` = 'primary' LIMIT 1`)).rows[0] as Row | undefined
  if (!group || input.groupKey !== 'primary') throw new NavError('Only the single Site Navigation tree is supported.', 409)
  if (input.parentId == null) throw new NavError('Home is the only root. Add every other menu under Home or an existing menu.', 409)
  const parent = (await run(sql`SELECT id, group_id, href, menu_type FROM nav_items WHERE id = ${input.parentId} LIMIT 1`)).rows[0] as Row | undefined
  if (!parent || Number(parent.group_id) !== Number(group.id)) throw new NavError('Choose a parent from the single Site Navigation tree.', 409)
  if (parent.menu_type === 'external') throw new NavError('A submenu cannot be nested under an external URL.')

  const menuType: MenuType = input.menuType === 'folder' ? 'folder' : input.menuType === 'external' ? 'external' : 'page'
  const requestedSlug = input.slug || (menuType === 'page' ? labelEn.toLowerCase().replace(/[^a-z0-9]+/g, '-') : '')
  const slug = normalizeStoredMenuHref(requestedSlug, menuType)
  const sectionCount = cleanSectionCount(input.sectionCount ?? 1)
  const sectionContentType = cleanSectionType(input.sectionContentType ?? 'richText')
  const sectionButtonType = cleanButtonType(input.sectionButtonType ?? 'none')
  const renderedComponents = menuType === 'page' ? checkRenderedComponents(input.renderedComponents) : []
  if (menuType === 'page') await assertSlugFree(slug, undefined, slug)
  // MySQL rejects INSERT ... VALUES expressions that read from the same target
  // table (error 1093). Lock the parent row, calculate the next sibling order
  // in a separate statement, and then insert on the same transaction. This
  // serializes concurrent creations beneath the same parent without relying
  // on a PostgreSQL-only INSERT subquery.
  const inserted = await withDbTransaction(async (execute) => {
    const lockedParent = await execute(sql`SELECT id FROM nav_items WHERE id = ${input.parentId} FOR UPDATE`)
    if (!lockedParent.rows.length) throw new NavError('The selected parent menu no longer exists.', 409)
    const orderResult = await execute(sql`
      SELECT COALESCE(MAX(sort_order) + 1, 0) AS next_sort_order
      FROM nav_items
      WHERE group_id = ${Number(group.id)} AND parent_id = ${input.parentId}
    `)
    const nextSortOrder = Number((orderResult.rows[0] as Row | undefined)?.next_sort_order ?? 0)
    const insertedResult = await execute(sql`
      INSERT INTO nav_items (group_id, parent_id, label_en, label_bn, href, content_types, menu_type, section_count, section_content_type, section_button_type, typography, sort_order)
      VALUES (${Number(group.id)}, ${input.parentId}, ${labelEn}, ${labelBn}, ${slug}, ${JSON.stringify(renderedComponents)}, ${menuType}, ${sectionCount}, ${sectionContentType}, ${sectionButtonType}, ${input.typography ? JSON.stringify(input.typography) : null}, ${nextSortOrder})
      RETURNING id
    `)
    const id = Number((insertedResult.rows[0] as Row | undefined)?.id)
    if (!id) throw new NavError('The navigation item could not be created.', 503)
    if (menuType === 'page') {
      const loadedExistingPage = await loadPageWithExecutor(execute, slug)
      const existingPage = loadedExistingPage?.page
      const preserveExistingSections = Boolean(existingPage?.sections?.length)
      const preservedCount = Math.max(sectionCount, existingPage?.sections?.length || 0)
      await getNavigationHooks().savePage(slug, menuPage(slug, labelEn, labelBn, existingPage, { sectionCount: preservedCount, sectionContentType, sectionButtonType, retypeFirst: !preserveExistingSections, applyButtonSetting: !preserveExistingSections }), actor, execute)
      const createdPage = await execute(sql`SELECT slug FROM pages WHERE slug = ${slug} LIMIT 1`)
      if (!createdPage.rows.length) throw new NavError('The navigation item was not saved because its page document could not be created.', 503)
      await pruneLegacyPageAliases(canonicalizeCmsRoute(slug), execute)
    }
    return { id }
  })
  refresh()
  return { id: inserted.id, slug, menuType }
}

function stableMenuValue(value: unknown): string {
  if (typeof value === 'string') {
    try { return JSON.stringify(JSON.parse(value)) } catch { return value }
  }
  if (value == null) return ''
  try { return JSON.stringify(value) } catch { return String(value) }
}

export async function updateMenu(id: number, input: NavigationMenuUpdateInput, actor: string) {
  await ensureCmsSchema()
  await ensureLandingRootHierarchy()
  const item = (await run(sql`SELECT * FROM nav_items WHERE id = ${id} LIMIT 1`)).rows[0] as Row | undefined
  if (!item) throw new NavError('Menu not found.', 404)
  if (String(item.href) === '/' && item.menu_type !== 'folder') throw new NavError('Home is fixed. Edit its content in CMS → Page Builder.', 409)

  const parentId = input.parentId
  if (typeof parentId !== 'number' || !Number.isInteger(parentId) || parentId <= 0) throw new NavError('Choose a parent menu to set the navigation level.')
  const labelEn = input.labelEn.trim()
  if (!labelEn) throw new NavError('Menu name (English) is required.')
  const labelBn = ''
  const menuType: MenuType = input.menuType === 'folder' ? 'folder' : input.menuType === 'external' ? 'external' : 'page'
  const oldSlug = String(item.href || '')
  const oldMenuType: MenuType = item.menu_type === 'folder' ? 'folder' : item.menu_type === 'external' ? 'external' : 'page'
  const slug = normalizeStoredMenuHref(input.slug || (menuType === 'page' ? oldSlug : ''), menuType)
  const sectionCount = cleanSectionCount(input.sectionCount ?? item.section_count ?? 1)
  const sectionContentType = cleanSectionType(input.sectionContentType ?? item.section_content_type ?? 'richText')
  const sectionButtonType = cleanButtonType(input.sectionButtonType ?? item.section_button_type ?? 'none')
  const renderedComponents = menuType === 'page' ? checkRenderedComponents(input.renderedComponents) : []
  const oldCanonicalSlug = oldMenuType === 'page' ? canonicalizeCmsRoute(oldSlug) : ''
  const newCanonicalSlug = menuType === 'page' ? canonicalizeCmsRoute(slug) : ''
  const routeChanged = oldMenuType !== menuType || oldCanonicalSlug !== newCanonicalSlug
  if (menuType === 'page' && routeChanged) await assertSlugFree(slug, id, oldCanonicalSlug || oldSlug)

  const snapshot = (row: Row) => [
    row.id, row.group_id, row.parent_id ?? null, row.href, row.label_en, row.label_bn,
    row.menu_type, row.sort_order, row.section_count, row.section_content_type,
    row.section_button_type, stableMenuValue(row.content_types), stableMenuValue(row.typography), row.version ?? 1, row.updated_at ?? '',
  ].map((value) => String(value ?? '∅')).join('|')

  await withDbTransaction(async (execute) => {
    const lockedItemResult = await execute(sql`SELECT * FROM nav_items WHERE id = ${id} LIMIT 1 FOR UPDATE`)
    const lockedItem = lockedItemResult.rows[0] as Row | undefined
    if (!lockedItem) throw new NavError('This menu no longer exists. Reload navigation.', 409)
    if (Number(lockedItem.version || 1) !== input.expectedVersion || snapshot(lockedItem) !== snapshot(item)) throw new NavError('This menu changed in another session. Your draft is retained; the latest menu version has been loaded. Review and retry.', 409)

    const groupRows = (await execute(sql`SELECT id, parent_id, group_id, menu_type, href FROM nav_items WHERE group_id = ${Number(item.group_id)} FOR UPDATE`)).rows as Row[]
    const groupById = new Map(groupRows.map((row) => [Number(row.id), row]))
    const selectedParent = groupById.get(parentId)
    if (!selectedParent) throw new NavError('Choose a parent from the Site Navigation tree.', 409)
    if (selectedParent.menu_type === 'external' || /^https?:\/\//i.test(String(selectedParent.href || ''))) throw new NavError('A submenu cannot be nested under an external URL. Choose Home, a page, or a folder instead.', 409)
    const visitedParents = new Set<number>()
    let ancestorId: number | null = parentId
    while (ancestorId !== null) {
      if (ancestorId === id) throw new NavError('An item cannot be moved beneath itself or one of its own submenus.', 409)
      if (visitedParents.has(ancestorId)) throw new NavError('The existing navigation contains a hierarchy loop. Correct the tree before moving this item.', 409)
      visitedParents.add(ancestorId)
      const ancestor = groupById.get(ancestorId)
      ancestorId = ancestor?.parent_id == null ? null : Number(ancestor.parent_id)
    }

    let targetSortOrder = Number(item.sort_order ?? 0)
    if (Number(item.parent_id ?? 0) !== parentId) {
      const nextPosition = await execute(sql`SELECT COALESCE(MAX(sort_order) + 1, 0) AS next_sort_order FROM nav_items WHERE group_id = ${Number(item.group_id)} AND parent_id = ${parentId} AND id <> ${id}`)
      targetSortOrder = Number((nextPosition.rows[0] as Row | undefined)?.next_sort_order ?? 0)
    }

    // The menu route and the page document are now changed on the same MySQL
    // connection. A failed page save rolls back the navigation edit as well.
    if (menuType === 'page' && routeChanged) {
      const [existingNav, existingPage] = await Promise.all([
        execute(sql`SELECT id FROM nav_items WHERE href = ${slug} AND id <> ${id} LIMIT 1`),
        execute(sql`SELECT id FROM pages WHERE slug = ${slug} LIMIT 1`),
      ])
      if (existingNav.rows.length) throw new NavError(`The slug ${slug} is already used by another menu.`, 409)
      if (existingPage.rows.length && slug !== oldCanonicalSlug && slug !== oldSlug) throw new NavError(`A page already exists at ${slug}.`, 409)
    }

    const loadedPage = oldMenuType === 'page' ? await loadPageWithExecutor(execute, oldSlug) : undefined
    const base = loadedPage?.page
    await execute(sql`UPDATE nav_items SET parent_id = ${parentId}, sort_order = ${targetSortOrder}, label_en = ${labelEn}, label_bn = ${labelBn}, href = ${slug}, content_types = ${JSON.stringify(renderedComponents)}, menu_type = ${menuType}, section_count = ${sectionCount}, section_content_type = ${sectionContentType}, section_button_type = ${sectionButtonType}, typography = ${input.typography ? JSON.stringify(input.typography) : null}, version = version + 1, updated_at = UTC_TIMESTAMP(3) WHERE id = ${id}`)

    if (menuType === 'page') {
      const documentNeedsCanonicalizing = Boolean(base && loadedPage?.sourceSlug !== slug)
      const shouldSavePage = routeChanged || !base || documentNeedsCanonicalizing || (base?.title?.en === String(item.label_en || '') && labelEn !== String(item.label_en || ''))
      if (shouldSavePage) {
        let pageValue: PageData
        if (base) {
          const nextTitle = base.title?.en === String(item.label_en || '') && labelEn !== String(item.label_en || '')
            ? { ...(base.title || { en: labelEn, bn: labelBn }), en: labelEn }
            : base.title || { en: labelEn, bn: labelBn }
          pageValue = { ...base, slug, title: nextTitle } as PageData
        } else {
          pageValue = menuPage(slug, labelEn, labelBn, undefined, { sectionCount, sectionContentType, sectionButtonType })
        }
        await getNavigationHooks().savePage(slug, pageValue, actor, execute)
      }
      await pruneLegacyPageAliases(newCanonicalSlug, execute)
      if (oldMenuType === 'page' && oldCanonicalSlug && oldCanonicalSlug !== '/' && oldCanonicalSlug !== newCanonicalSlug) {
        const references = (await execute(sql`SELECT href FROM nav_items WHERE COALESCE(menu_type, 'page') = 'page'`)).rows as Row[]
        const oldRouteStillReferenced = references.some((reference) => canonicalizeCmsRoute(String(reference.href || '')) === oldCanonicalSlug)
        const isProtectedCollection = CONTENT_COLLECTION_ROUTES.some((route) => route.slug === oldCanonicalSlug)
        if (!oldRouteStillReferenced && !isProtectedCollection) {
          const staleSlugs = Array.from(new Set([
            oldSlug,
            oldCanonicalSlug,
            ...Object.keys(LEGACY_ROUTE_ALIASES).filter((alias) => canonicalizeCmsRoute(alias) === oldCanonicalSlug),
          ])).filter((candidate) => candidate && candidate !== '/' && canonicalizeCmsRoute(candidate) !== newCanonicalSlug)
          if (staleSlugs.length) {
            const staleList = sql.join(staleSlugs.map((candidate) => sql`${candidate}`), sql`, `)
            await execute(sql`DELETE FROM pages WHERE slug IN (${staleList})`)
          }
        }
      }
    }
  })
  refresh()
}

/**
 * Removes a navigation branch. By default page documents are retained as
 * unlinked/orphan pages so deleting a menu cannot silently delete authored
 * website content. Page Builder's explicit page-delete action opts into
 * deleting the associated page documents in the same transaction.
 */
export async function deleteMenu(id: number, options: { deletePages?: boolean; expectedVersion?: number } = {}) {
  await ensureCmsSchema()
  await ensureLandingRootHierarchy()
  const deletePages = options.deletePages === true
  const result = await withDbTransaction(async (execute) => {
    const removed = (await execute(sql`
      WITH RECURSIVE tree AS (
        SELECT id, href FROM nav_items WHERE id = ${id}
        UNION ALL
        SELECT n.id, n.href FROM nav_items n JOIN tree t ON n.parent_id = t.id
      ) SELECT id, href FROM tree
    `)).rows as Row[]
    if (!removed.length) throw new NavError('Menu not found.', 404)
    if (removed.some((row) => String(row.href) === '/')) throw new NavError('Home is the landing page and cannot be removed from Site Navigation. Edit its content in CMS → Page Builder.', 409)
    const ids = sql.join(removed.map((row) => sql`${Number(row.id)}`), sql`, `)
    const lockedRows = (await execute(sql`SELECT id, version FROM nav_items WHERE id IN (${ids}) FOR UPDATE`)).rows as Row[]
    if (options.expectedVersion !== undefined) {
      const root = lockedRows.find((row) => Number(row.id) === id)
      if (!root || Number(root.version || 1) !== options.expectedVersion) {
        throw new NavError('This menu changed in another session. Reload the latest navigation before deleting it.', 409)
      }
    }
    await execute(sql`DELETE FROM nav_items WHERE id IN (${ids})`)

    if (!deletePages) return { menus: removed.length, pages: 0 }
    const protectedCollectionPaths = new Set(CONTENT_COLLECTION_ROUTES.map((route) => route.slug))
    const removedRoutes = new Set(removed
      .map((row) => String(row.href || ''))
      .filter((href) => href.startsWith('/') && href !== '/')
      .map((href) => canonicalizeCmsRoute(href)))
    const remainingNavigation = (await execute(sql`SELECT href FROM nav_items WHERE COALESCE(menu_type, 'page') = 'page' AND href LIKE '/%'`)).rows as Row[]
    const stillReferencedRoutes = new Set(remainingNavigation.map((row) => canonicalizeCmsRoute(String(row.href || ''))))
    const deletableRoutes = Array.from(removedRoutes).filter((route) => !protectedCollectionPaths.has(route) && !stillReferencedRoutes.has(route))
    const pageCandidates = new Set<string>()
    for (const route of deletableRoutes) {
      pageCandidates.add(route)
      for (const alias of Object.keys(LEGACY_ROUTE_ALIASES)) if (canonicalizeCmsRoute(alias) === route) pageCandidates.add(alias)
    }
    let pages = 0
    if (pageCandidates.size) {
      const list = sql.join(Array.from(pageCandidates).map((candidate) => sql`${candidate}`), sql`, `)
      pages = (await execute(sql`DELETE FROM pages WHERE slug IN (${list}) RETURNING id`)).rows.length
    }
    return { menus: removed.length, pages }
  })
  refresh()
  return result
}

/** Persists the single Site Navigation tree (parent/child + order). */
export async function saveNavigationOrder(groupKey: string, tree: MoveNode[]) {
  await ensureCmsSchema()
  await ensureLandingRootHierarchy()
  if (groupKey !== 'primary') throw new NavError('Only the single Site Navigation tree is supported.', 409)

  await withDbTransaction(async (execute) => {
    const group = (await execute(sql`SELECT id FROM nav_groups WHERE \`key\` = 'primary' LIMIT 1 FOR UPDATE`)).rows[0] as Row | undefined
    if (!group) throw new NavError('The primary navigation group is missing.', 409)
    // Lock the complete tree before validating the proposed order. This prevents
    // two administrators from applying overlapping reorder operations.
    const existingRows = (await execute(sql`
      SELECT id, version, parent_id, sort_order, href, menu_type
      FROM nav_items WHERE group_id = ${Number(group.id)} FOR UPDATE
    `)).rows as Row[]
    const existing = new Set(existingRows.map((row) => Number(row.id)))
    const landingRow = existingRows.find((row) => String(row.href) === '/')
    if (!landingRow) throw new NavError('The fixed Home menu is missing. Run the navigation migration / database seed.', 409)
    const landingId = Number(landingRow.id)
    const flat: Array<{ id: number; parent: number | null; order: number }> = []
    const seen = new Set<number>()
    const byId = new Map(existingRows.map((row) => [Number(row.id), row]))
    const walk = (nodes: MoveNode[], parent: number | null) => {
      nodes.forEach((node, order) => {
        const id = Number(node.id)
        if (!existing.has(id) || seen.has(id)) throw new NavError('The navigation changed in another session. Reload and try again.', 409)
        const stored = byId.get(id)
        if (!stored || Number(stored.version || 1) !== Number(node.version)) throw new NavError('A menu changed in another session. Your reorder was not applied; reload the navigation and try again.', 409)
        seen.add(id)
        flat.push({ id, parent, order })
        walk(node.children || [], id)
      })
    }
    walk(tree, null)
    if (seen.size !== existing.size) throw new NavError('The navigation changed in another session. Reload and try again.', 409)
    if (tree.length !== 1 || Number(tree[0]?.id) !== landingId || landingRow.parent_id != null) {
      throw new NavError('Home must remain the only root of the navigation tree.', 409)
    }

    for (const item of flat) {
      const current = byId.get(item.id)
      if (!current) throw new NavError('The navigation changed in another session. Reload and try again.', 409)
      if (String(current.href) === '/' && item.parent !== null) throw new NavError('Home must remain at the root of navigation.', 409)
      if (String(current.href) !== '/' && item.parent === null) throw new NavError('Home is the only root. Keep every editable item beneath Home.', 409)
      if (item.parent !== null) {
        const parent = byId.get(item.parent)
        if (!parent) throw new NavError('A menu parent is missing. Reload the navigation and try again.', 409)
        if (parent.menu_type === 'external' || /^https?:\/\//i.test(String(parent.href || ''))) {
          throw new NavError('A submenu cannot be nested under an external URL. Choose an internal page or folder instead.', 409)
        }
      }
    }

    if (!flat.length) return
    const parentCases = sql.join(flat.map((item) => sql`WHEN ${item.id} THEN ${item.parent}`), sql` `)
    const orderCases = sql.join(flat.map((item) => sql`WHEN ${item.id} THEN ${item.order}`), sql` `)
    const ids = sql.join(flat.map((item) => sql`${item.id}`), sql`, `)
    await execute(sql`
      UPDATE nav_items
      SET parent_id = CASE id ${parentCases} ELSE parent_id END,
          sort_order = CASE id ${orderCases} ELSE sort_order END,
          version = version + 1, updated_at = UTC_TIMESTAMP(3)
      WHERE id IN (${ids})
    `)
  })
  refresh()
}


/**
 * Remove every "page" menu whose route equals `slug` (and its subtree). Returns `null` when no menu matched,
 * so callers can fall back to deleting only the page document.
 */
export async function removeMenusForPageSlug(slug: string): Promise<{ menus: number; pages: number } | null> {
  const groups = await getNavigationTree()
  const roots: number[] = []
  const collect = (nodes: NavNode[], matchedAncestor = false) => {
    for (const node of nodes) {
      const matches = node.menuType === 'page' && canonicalizeCmsRoute(node.slug) === slug
      if (matches && !matchedAncestor) roots.push(node.id)
      collect(node.children, matchedAncestor || matches)
    }
  }
  for (const group of groups) collect(group.items)
  if (!roots.length) return null
  let menus = 0
  let pages = 0
  for (const id of roots) {
    const removed = await deleteMenu(id)
    menus += removed.menus || 0
    pages += removed.pages || 0
  }
  return { menus, pages }
}
