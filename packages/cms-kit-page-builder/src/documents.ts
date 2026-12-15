/**
 * Page document store.
 *
 * Replaces the original application's monolithic `lib/site.ts`. Everything here is generic: pages live in the
 * `pages` table (`render_cache` holds the page JSON), the site-wide JSON document lives in `site_global_state`
 * and every overwrite of a page keeps the previous version in `page_revisions`.
 */
import { sql } from 'drizzle-orm'
import { revalidatePath, revalidateTag } from 'next/cache'
import type { ExternalValue, JsonObject, JsonValue } from '@cms-kit/core/types/json'
import type { PageData } from '@cms-kit/core/types/entityType'
import type { CmsPageIndexEntry, PublicGlobal } from '@cms-kit/core/types/site'
import { db, withDbRetry, withDbTransaction, type CmsDbExecutor } from '@cms-kit/core/server/db'
import { canonicalizeCmsRoute, LEGACY_ROUTE_ALIASES } from '@cms-kit/core/content/routes'
import { CONTENT_COLLECTION_ROUTES, COMPONENTS } from '@cms-kit/core/content/components'
import { supportsLocationMap } from '@cms-kit/core/content/locationMap'
import { validatePageComponentLayers } from '@cms-kit/core/content/component-policy'
import { getNavigationTree, type NavNode } from '@cms-kit/navigation/navigation'

type Row = Record<string, unknown>
const jsonb = (value: unknown) => sql`${JSON.stringify(value ?? null)}`
const asRecord = (value: unknown): Record<string, unknown> | null => {
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null
    } catch { return null }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
}
const text = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback)

function collectionPageScaffold(route: (typeof CONTENT_COLLECTION_ROUTES)[number]) {
  const component = route.component
  return {
    slug: resolvePagePath(route.slug),
    title: route.title,
    subtitle: route.subtitle,
    status: 'published' as const,
    sortOrder: 0,
    sections: [{
      type: 'contentFeed' as const,
      visible: true,
      heading: route.heading,
      components: [component],
      items: [],
      columns: 3,
      sectionId: `collection-${route.slug.replace(/[^a-z0-9]+/gi, '-')}`,
      contentCollection: {
        enabled: true,
        component,
        maxItems: 12,
        layout: 'grid' as const,
        mobileLayout: 'auto' as const,
        mobileColumns: 1 as const,
        columns: 3,
        gap: 24,
        viewportItems: 3,
        showSearch: true,
        showCategoryFilter: true,
        showYearFilter: true,
      },
    }],
  }
}


function homePageScaffold() {
  const bilingual = (en: string) => ({ en, bn: '' })
  const collection = (component: 'service' | 'reason' | 'operation' | 'stat', maxItems: number, columns: 2 | 3 | 4 = 3) => ({
    enabled: true, component, maxItems, layout: 'grid' as const, mobileLayout: 'auto' as const,
    mobileColumns: 1 as const, columns, gap: 24, viewportItems: columns,
    showSearch: false, showCategoryFilter: false, showYearFilter: false,
  })
  return {
    slug: '/', title: bilingual('People Pulse Global Ltd'),
    subtitle: bilingual('Professional Services. Reliable People. Meaningful Impact.'),
    status: 'published' as const, sortOrder: -1,
    sections: [
      {
        type: 'richText' as const, visible: true, sectionId: 'home-hero',
        eyebrow: bilingual('UK-based professional services'),
        heading: bilingual('Professional Services. Reliable People. Meaningful Impact.'),
        body: [bilingual('People Pulse Global Ltd delivers dependable recruitment, temporary staffing, commercial cleaning, visa application support and business services. We build lasting partnerships and create positive opportunities for individuals, businesses and communities.')],
        image: { src: '/img/about-3.jpg', alt: bilingual('People Pulse Global professional services') },
      },
      {
        type: 'contentFeed' as const, visible: true, sectionId: 'home-service-areas',
        eyebrow: bilingual('What we do'), heading: bilingual('Services that support people and businesses'),
        components: ['service'] as const, items: [], columns: 3,
        contentCollection: collection('service', 12, 3),
      },
      {
        type: 'stats' as const, visible: true, sectionId: 'home-company-facts',
        eyebrow: bilingual('At a glance'), heading: bilingual('A dependable partner, focused on people'),
        items: [
          { value: 'UK', label: bilingual('Company base'), note: bilingual('United Kingdom') },
          { value: '5', label: bilingual('Core service areas'), note: bilingual('Integrated professional support') },
          { value: '1', label: bilingual('Shared commitment'), note: bilingual('Reliable service and meaningful impact') },
        ],
      },
      {
        type: 'richText' as const, visible: true, sectionId: 'home-visa-feature',
        eyebrow: bilingual('Existing PPG service · Visa processing'),
        heading: bilingual('Make your next move with clear guidance.'),
        body: [bilingual('Explore relevant visa categories and receive support to organise the application steps and information required for your circumstances. People Pulse Global provides coordination and application support; decisions remain with the relevant authorities.')],
        image: { src: '/img/about-3.jpg', alt: bilingual('Travel documents and visa support') },
      },
      {
        type: 'cards' as const, visible: true, sectionId: 'home-why-ppg',
        eyebrow: bilingual('Why People Pulse Global'), heading: bilingual('Professional delivery, built around people'),
        items: [
          { title: bilingual('People-first approach'), body: bilingual('We consider the needs of candidates, clients and communities in the way we coordinate our services.') },
          { title: bilingual('Clear communication'), body: bilingual('We aim to make responsibilities, requirements and next steps understandable.') },
          { title: bilingual('Dependable coordination'), body: bilingual('We connect the right people, services and processes to support practical outcomes.') },
          { title: bilingual('Responsible impact'), body: bilingual('We support community initiatives through responsible fundraising and project coordination.') },
        ], columns: 2,
      },
      {
        type: 'contentFeed' as const, visible: true, sectionId: 'home-service-process',
        eyebrow: bilingual('How we work'), heading: bilingual('A clear process from enquiry to delivery'),
        components: ['operation'], items: [], columns: 3,
        contentCollection: collection('operation', 6, 3),
      },
      {
        type: 'contentFeed' as const, visible: true, sectionId: 'home-company-strengths',
        heading: bilingual('The standards behind our work'), components: ['reason'], items: [], columns: 3,
        contentCollection: collection('reason', 6, 3),
      },
      {
        type: 'cta' as const, visible: true, sectionId: 'home-contact-cta',
        heading: bilingual('Let’s discuss how we can support you'),
        body: bilingual('Tell us what you need and our team will help identify the appropriate next steps.'),
        primary: { label: bilingual('Contact People Pulse Global'), href: '/contact' },
        secondary: { label: bilingual('Explore our services'), href: '/services' },
      },
    ],
  }
}

function isPageDocument(value: unknown) {
  const page = asRecord(value)
  return Boolean(page && Array.isArray(page.sections))
}

function isGeneratedScaffoldDocument(value: unknown) {
  const page = asRecord(value)
  if (!page || !Array.isArray(page.sections)) return false
  if (page.__cmsScaffold === true) return true
  if (page.sections.length !== 1) return false
  const section = asRecord(page.sections[0])
  if (!section) return false
  if (section.type === 'contentFeed' && typeof section.sectionId === 'string' && section.sectionId.startsWith('collection-')) {
    return Array.isArray(section.items) && section.items.length === 0
      && asRecord(section.contentCollection)?.enabled === true
  }
  if (section.type === 'richText') {
    const body = Array.isArray(section.body) ? section.body : []
    return body.every((paragraph) => {
      const copy = asRecord(paragraph)
      return !String(copy?.en ?? paragraph ?? '').trim() && !String(copy?.bn ?? '').trim()
    })
  }
  return false
}

export const CONTENT_CACHE_TAG = 'site-content'
export const resolvePagePath = (path: string) => canonicalizeCmsRoute(path)

/** Paths to revalidate after a page changes. Hosts with locale prefixes can extend this via `setRevalidationPaths`. */
let pathExpander: (slug: string) => string[] = (slug) => [slug]
export function setRevalidationPaths(expander: (slug: string) => string[]) { pathExpander = expander }
function revalidatePage(slug: string) {
  for (const path of pathExpander(slug)) revalidatePath(path)
  revalidateTag(CONTENT_CACHE_TAG, { expire: 0 })
}

/* -------------------------------------------------------------------------- */
/* Reads                                                                      */
/* -------------------------------------------------------------------------- */

const iso = (value: unknown) => {
  if (value instanceof Date) return value.toISOString()
  const raw = String(value || '')
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,6})?$/.test(raw)) {
    const parsed = new Date(`${raw.replace(' ', 'T')}Z`)
    return Number.isNaN(parsed.getTime()) ? raw : parsed.toISOString()
  }
  return raw
}

async function readPageRows(slugs: string[], publishedOnly: boolean): Promise<Map<string, JsonObject>> {
  const result = new Map<string, JsonObject>()
  if (!slugs.length) return result
  const toEntry = (row: Row) => {
    const status = String(row.status || 'published')
    const meta = { status, sortOrder: Number(row.sort_order || 0), updatedAt: iso(row.updated_at) }
    if (publishedOnly && status !== 'published') return { __cmsMeta: meta, __unpublished: true } as JsonObject
    const document = asRecord(row.render_cache)
    if (document && Array.isArray(document.sections)) return { ...(document as JsonObject), __cmsMeta: meta } as JsonObject
    return null
  }
  const database = db
  if (!database) throw new Error('DATABASE_URL is not configured.')
  const pages = await withDbRetry(() => database.execute(sql`
    SELECT slug, render_cache, status, sort_order, updated_at FROM pages
    WHERE slug IN (${sql.join(slugs.map((slug) => sql`${slug}`), sql`, `)}) ${publishedOnly ? sql`AND status = 'published'` : sql``}`))
  for (const row of pages.rows as Row[]) { const entry = toEntry(row); if (entry) result.set(String(row.slug), entry) }
  return result
}

async function readGlobalRow(): Promise<{ value: JsonObject | null; updatedAt?: string }> {
  const database = db
  if (!database) throw new Error('DATABASE_URL is not configured.')
  const result = await withDbRetry(() => database.execute(sql`SELECT value, updated_at FROM site_global_state WHERE id = 1 LIMIT 1`))
  const row = result.rows[0] as Row | undefined
  return { value: asRecord(row?.value) as JsonObject | null, updatedAt: row ? iso(row.updated_at) : undefined }
}

/** Published page for a public route, or `null` (404). MySQL is the only source of page content. */
export async function getPublishedPage(slug: string): Promise<PageData | null> {
  const canonical = resolvePagePath(slug)
  const legacy = Object.keys(LEGACY_ROUTE_ALIASES).filter((alias) => alias !== canonical && resolvePagePath(alias) === canonical)
  const rows = await readPageRows([canonical, ...legacy], true)
  const canonicalEntry = rows.get(canonical)
  // A deliberate canonical draft must stay unpublished; never expose an older
  // alias over an explicit draft decision.
  if (canonicalEntry?.__unpublished) return null
  const legacyEntry = legacy.map((candidate) => rows.get(candidate)).find((candidate) => candidate && !isGeneratedScaffoldDocument(candidate))
  const entry = canonicalEntry && !isGeneratedScaffoldDocument(canonicalEntry)
    ? canonicalEntry
    : legacyEntry ?? canonicalEntry
  if (entry && !entry.__unpublished) {
    const { __cmsMeta: _meta, __unpublished: _unpublished, ...page } = entry
    return { ...page, slug: canonical } as unknown as PageData
  }
  return null
}

/** Published CMS page paths for sitemap/navigation tooling. The page document remains the only source of route metadata. */
export async function getPublishedPageRoutes(prefix?: string): Promise<Array<{ slug: string; lastModified: string; noIndex: boolean }>> {
  const database = db
  if (!database) throw new Error('DATABASE_URL is not configured.')
  const normalizedPrefix = prefix ? `${resolvePagePath(prefix).replace(/\/+$/, '')}/` : ''
  const result = await withDbRetry(() => database.execute(sql`
    SELECT slug, updated_at, render_cache FROM pages
    WHERE status = 'published' ORDER BY sort_order ASC, slug ASC
  `))
  const routes: Array<{ slug: string; lastModified: string; noIndex: boolean }> = []
  const seen = new Set<string>()
  for (const row of result.rows as Row[]) {
    const rawSlug = String(row.slug || '')
    const slug = resolvePagePath(rawSlug)
    if (!slug || (normalizedPrefix && !slug.startsWith(normalizedPrefix)) || seen.has(slug)) continue
    const document = asRecord(row.render_cache)
    if (!document || !Array.isArray(document.sections) || document.noIndex === true) continue
    seen.add(slug)
    routes.push({ slug, lastModified: iso(row.updated_at), noIndex: document.noIndex === true })
  }
  return routes
}

export async function getSiteGlobal(): Promise<PublicGlobal> {
  const value = (await readGlobalRow()).value
  if (!value) throw new Error('The site-wide CMS document is missing from MySQL. Run npm run cms:migrate.')
  return value as PublicGlobal
}

/** Data for the page-builder editor. Without a slug: the site-global document. */
export async function getCmsEditorData(slug?: string) {
  if (!slug) {
    const { value, updatedAt } = await readGlobalRow()
    return { global: (value ?? {}) as PublicGlobal, updatedAt }
  }
  const canonicalSlug = resolvePagePath(slug)
  // Older data may hold the page under a legacy alias; prefer the canonical row but keep the alias recoverable.
  const legacy = Object.keys(LEGACY_ROUTE_ALIASES).filter((alias) => alias !== canonicalSlug && resolvePagePath(alias) === canonicalSlug)
  const rows = await readPageRows([canonicalSlug, ...legacy], false)
  const canonicalEntry = rows.get(canonicalSlug)
  const legacyEntry = legacy.map((candidate) => rows.get(candidate)).find((candidate) => candidate && !isGeneratedScaffoldDocument(candidate))
  // Prefer authored legacy content over an empty canonical scaffold. Saving
  // from this editor will subsequently persist it to the canonical route.
  const raw = canonicalEntry && !isGeneratedScaffoldDocument(canonicalEntry)
    ? canonicalEntry
    : legacyEntry ?? canonicalEntry ?? legacy.map((candidate) => rows.get(candidate)).find(Boolean)
  const meta = asRecord(raw?.__cmsMeta)
  let override: JsonObject | null = null
  if (raw) { override = { ...raw }; delete override.__cmsMeta; delete override.__unpublished }
  return {
    slug: canonicalSlug, fallback: null, override,
    meta: canonicalSlug === '/' ? { ...(meta ?? {}), status: 'published' } : meta,
  }
}

export type AvailableMenuNode = { label: { en: string; bn: string }; href: string; menuType?: string; children?: AvailableMenuNode[] }

async function getAvailableMenus() {
  const normalize = (nodes: NavNode[]): AvailableMenuNode[] => nodes.map((node) => ({
    label: { en: node.labelEn, bn: node.labelBn }, href: node.slug, menuType: node.menuType,
    children: node.children?.length ? normalize(node.children) : undefined,
  }))
  const groups = await getNavigationTree()
  return groups.map((group) => ({ key: group.key, label: { en: group.labelEn, bn: group.labelBn }, items: normalize(group.items) }))
}

/** Every stored page (including drafts and orphans) with its navigation link, plus the available menu tree. */
export async function getCmsMenuIndex() {
  const database = db
  if (!database) throw new Error('DATABASE_URL is not configured.')
  const availableMenus = await getAvailableMenus()
  const byCanonical = new Map<string, CmsPageIndexEntry & { sourceSlug: string; updatedAtMs: number; hasAuthoredContent: boolean }>()
  const add = (raw: Row) => {
    const sourceSlug = String(raw.slug || '').trim()
    if (!sourceSlug) return
    const slug = resolvePagePath(sourceSlug)
    const updatedAt = iso(raw.updated_at)
    const updatedAtMs = Date.parse(updatedAt) || 0
    const candidate = {
      slug,
      title: { en: String(raw.title_en || (slug === '/' ? 'Home' : slug)), bn: String(raw.title_bn || raw.title_en || (slug === '/' ? 'Home' : slug)) },
      subtitle: raw.subtitle_en || raw.subtitle_bn ? { en: String(raw.subtitle_en || ''), bn: String(raw.subtitle_bn || '') } : undefined,
      status: slug === '/' ? 'published' : String(raw.status || 'published'),
      sortOrder: slug === '/' ? -1 : Number(raw.sort_order || 0),
      ...(updatedAt ? { updatedAt } : {}), sourceSlug, updatedAtMs,
      hasAuthoredContent: isPageDocument(raw.render_cache) && !isGeneratedScaffoldDocument(asRecord(raw.render_cache)),
    }
    const current = byCanonical.get(slug)
    const candidateCanonical = sourceSlug === slug
    const currentCanonical = current?.sourceSlug === slug
    const hasContent = candidate.hasAuthoredContent
    const currentHasContent = current?.hasAuthoredContent === true
    if (!current
      || (hasContent && !currentHasContent)
      || (hasContent === currentHasContent && candidateCanonical && !currentCanonical)
      || (hasContent === currentHasContent && candidateCanonical === currentCanonical && updatedAtMs > current.updatedAtMs)) {
      byCanonical.set(slug, candidate)
    }
  }
  const [pages, nav] = await Promise.all([
    withDbRetry(() => database.execute(sql`SELECT slug, title_en, title_bn, subtitle_en, subtitle_bn, status, updated_at, sort_order, render_cache FROM pages ORDER BY sort_order ASC, slug ASC`)),
    withDbRetry(() => database.execute(sql`SELECT id, parent_id, href, label_en, label_bn, is_visible, menu_type, sort_order FROM nav_items ORDER BY sort_order ASC, id ASC`)),
  ])
  const pageRows = pages.rows as Row[]
  // A row with NULL/invalid render_cache is not yet an editable page document.
  // Some MySQL clients return JSON columns as strings, so parse both shapes.
  const pageRowsWithDocument = pageRows.filter((row) => isPageDocument(row.render_cache))
  const pageSlugSet = new Set(pageRowsWithDocument.map((row) => resolvePagePath(String(row.slug || ''))))
  for (const row of pageRowsWithDocument) {
    let document = asRecord(row.render_cache)
    const canonicalSlug = resolvePagePath(String(row.slug || '/'))
    // Upgrade only untouched starter documents. Any editor save clears __cmsScaffold,
    // so authored page content is never replaced by this starter composition.
    if (canonicalSlug === '/' && document?.__cmsScaffold === true) {
      const starter = homePageScaffold()
      await savePage(database, '/', { ...starter, __cmsScaffold: true }, undefined, undefined, true)
      document = { ...starter, __cmsScaffold: true }
    } else if (document && isGeneratedScaffoldDocument(document) && document.__cmsScaffold !== true) {
      await savePage(database, canonicalSlug, { ...document, __cmsScaffold: true }, undefined, undefined, true)
      document = { ...document, __cmsScaffold: true }
    }
    add({ ...row, title_en: document?.title && asRecord(document.title)?.en || row.title_en, title_bn: document?.title && asRecord(document.title)?.bn || row.title_en, render_cache: document || row.render_cache })
  }

  // Repair legacy/incomplete page rows instead of silently hiding them from the
  // Page Builder index. Their database slug and status are retained.
  for (const row of pageRows) {
    const rawSlug = String(row.slug || '').trim()
    if (!rawSlug) continue
    const key = resolvePagePath(rawSlug)
    if (pageSlugSet.has(key)) continue
    const titleEn = String(row.title_en || (key === '/' ? 'Home' : key.split('/').filter(Boolean).at(-1) || key))
    const titleBn = String(row.title_bn || titleEn)
    const status = key === '/' ? 'published' : String(row.status || 'published')
    const scaffold = key === '/'
      ? { ...homePageScaffold(), status: status as 'draft' | 'published' | 'archived', __cmsScaffold: true }
      : {
          slug: key,
          title: { en: titleEn, bn: titleBn },
          subtitle: { en: String(row.subtitle_en || ''), bn: String(row.subtitle_bn || '') },
          sections: [{ type: 'richText' as const, visible: true, heading: { en: titleEn, bn: titleBn }, body: [{ en: `Edit “${titleEn}” in CMS → Page Builder to add its content.`, bn: '' }] }],
          status: status as 'draft' | 'published' | 'archived',
          sortOrder: Number(row.sort_order || 0),
          __cmsScaffold: true,
        }
    await savePage(database, key, scaffold, undefined, undefined, true)
    pageSlugSet.add(key)
    add({ ...row, slug: key, title_en: titleEn, title_bn: titleBn, status, render_cache: scaffold })
  }

  const navRows = nav.rows as Row[]
  const navById = new Map(navRows.map((row) => [Number(row.id), row]))
  const navBySlug = new Map<string, { id: number; visible: boolean; label: string; path: string; level: number; sortPath: string }>()
  // Home is a fixed page rather than an ordinary editable navigation item.
  // Always expose it in Page Builder and in Site Content page selectors, even
  // when an older nav_items row uses menu_type='landing' or has no page row yet.
  if (!pageSlugSet.has('/')) {
    const homeScaffold = { ...homePageScaffold(), __cmsScaffold: true }
    await savePage(database, '/', homeScaffold, undefined, undefined, true)
    pageSlugSet.add('/')
    add({ slug: '/', title_en: 'Home', title_bn: 'Home', subtitle_en: 'People Pulse Global Ltd', status: 'published', sort_order: -1, updated_at: new Date().toISOString(), render_cache: homeScaffold })
  }

  // The fixed homepage has historically been stored as menu_type='landing' in
  // some databases. It is still a local page and must appear in the editor.
  for (const raw of navRows) {
    const href = String(raw.href || '')
    const menuType = String(raw.menu_type || 'page')
    const isHome = resolvePagePath(href) === '/'
    const localPage = menuType === 'page' || (isHome && menuType !== 'folder' && menuType !== 'external')
    if (!href.startsWith('/') || !localPage) continue
    const key = resolvePagePath(href)
    const current = navBySlug.get(key)
    const chain: Row[] = []
    const visited = new Set<number>()
    let cursor: Row | undefined = raw
    while (cursor) {
      const id = Number(cursor.id)
      if (visited.has(id)) break
      visited.add(id)
      chain.unshift(cursor)
      // Keep the nullable database value out of the traversal variable's inferred type.
      // The explicit annotation also avoids TS7022's circular inference in this loop.
      const parentId: number = cursor.parent_id == null ? 0 : Number(cursor.parent_id)
      const nextParent: Row | undefined = parentId > 0 ? navById.get(parentId) : undefined
      cursor = nextParent
    }
    const labels = chain.map((node) => String(node.label_en || node.href || '').trim()).filter(Boolean)
    const sortPath = chain.map((node) => String(Math.max(0, Number(node.sort_order || 0))).padStart(6, '0')).join('.')
    const candidate = {
      id: Number(raw.id),
      visible: raw.is_visible !== false && raw.is_visible !== 0 && raw.is_visible !== '0' && raw.is_visible !== 'false',
      label: String(raw.label_en || href),
      path: labels.join(' / '),
      level: Math.max(1, chain.length),
      sortPath,
    }
    if (!current || candidate.id < current.id) navBySlug.set(key, candidate)

    // Every page-type navigation item must have an editable Page Builder document.
    // Folder nodes and external links intentionally do not create local pages.
    if (!pageSlugSet.has(key)) {
      const labelEn = String(raw.label_en || href.split('/').filter(Boolean).at(-1) || href)
      const labelBn = String(raw.label_bn || '')
      const collectionRoute = CONTENT_COLLECTION_ROUTES.find((route) => resolvePagePath(route.slug) === key)
      const baseScaffold = collectionRoute
        ? collectionPageScaffold(collectionRoute)
        : {
            slug: key,
            title: { en: labelEn, bn: labelBn },
            subtitle: { en: '', bn: '' },
            sections: [{ type: 'richText' as const, visible: true, heading: { en: labelEn, bn: labelBn }, body: [{ en: key === '/' ? 'Edit this page in CMS → Page Builder to add your homepage sections.' : 'Add this page content in CMS → Page Builder.', bn: '' }] }],
            status: 'published' as const,
            sortOrder: key === '/' ? -1 : Math.max(0, Number(raw.sort_order || 0)),
          }
      const scaffold = { ...baseScaffold, __cmsScaffold: true }
      await savePage(database, key, scaffold, undefined, undefined, true)
      pageSlugSet.add(key)
      add({ slug: key, title_en: collectionRoute?.title.en || labelEn, title_bn: collectionRoute?.title.bn || labelBn, subtitle_en: collectionRoute?.subtitle.en, subtitle_bn: collectionRoute?.subtitle.bn, status: 'published', sort_order: raw.sort_order, updated_at: new Date().toISOString() })
    }
  }

  // The standard CMS collections remain available in Page Builder even if an
  // administrator has temporarily removed their menu link. This also makes
  // Site Content destination selectors usable before a menu is added.
  for (const route of CONTENT_COLLECTION_ROUTES) {
    const key = resolvePagePath(route.slug)
    if (pageSlugSet.has(key)) continue
    const scaffold = collectionPageScaffold(route)
    await savePage(database, key, { ...scaffold, __cmsScaffold: true }, undefined, undefined, true)
    pageSlugSet.add(key)
    add({
      slug: key,
      title_en: route.title.en,
      title_bn: route.title.bn,
      subtitle_en: route.subtitle.en,
      subtitle_bn: route.subtitle.bn,
      status: 'published',
      sort_order: 0,
      updated_at: new Date().toISOString(),
    })
  }

  const availablePages = Array.from(byCanonical.values())
    .map(({ sourceSlug: _s, updatedAtMs: _u, hasAuthoredContent: _content, ...page }) => {
      const navigation = navBySlug.get(page.slug)
      return { ...page, ...(navigation ? { navigationId: navigation.id, navigationVisible: navigation.visible, navigationLabel: navigation.label, navigationPath: navigation.path, navigationLevel: navigation.level, navigationSortPath: navigation.sortPath } : {}) }
    })
    .sort((a, b) => {
      if (a.navigationSortPath && b.navigationSortPath) return a.navigationSortPath.localeCompare(b.navigationSortPath) || a.slug.localeCompare(b.slug)
      if (a.navigationSortPath) return -1
      if (b.navigationSortPath) return 1
      return a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug)
    })
  return { availablePages, availableMenus }
}

export async function getAllCmsContent() {
  const [{ value, updatedAt }, index] = await Promise.all([readGlobalRow(), getCmsMenuIndex()])
  const rows = await readPageRows(index.availablePages.map((page) => page.slug), false)
  const overrides: Record<string, JsonValue> = {}
  for (const [slug, entry] of rows) { const { __cmsMeta: _m, __unpublished: _u, ...page } = entry; overrides[slug] = page as JsonValue }
  return { global: (value ?? {}) as PublicGlobal, updatedAt, overrides, ...index }
}

/* -------------------------------------------------------------------------- */
/* Writes                                                                     */
/* -------------------------------------------------------------------------- */

const COLLECTION_LAYOUTS: Record<string, string[]> = {
  cards: ['grid', 'carousel', 'masonry', 'list'], contentFeed: ['grid', 'carousel', 'masonry', 'list'],
  carousel: ['carousel', 'grid', 'list'], gallery: ['grid', 'masonry'], stats: ['grid', 'list'],
}

/** Normalises section ids and `contentCollection` settings so stored pages are always renderable. */
function normalizeSections(slug: string, sections: unknown[]): unknown[] {
  const contentTypes = Object.keys(COMPONENTS)
  return sections.map((rawSection, index) => {
    const section = asRecord(rawSection)
    if (!section) return rawSection
    const sectionId = typeof section.sectionId === 'string' && section.sectionId.trim() ? section.sectionId : `section-${slug.replace(/[^a-z0-9]+/gi, '-')}-${index + 1}`
    const components = Array.isArray(section.components) ? section.components : []
    const stored = asRecord(section.contentCollection)
    const selected = String(stored?.component ?? components.find((item) => typeof item === 'string' && contentTypes.includes(item)) ?? contentTypes[0])
    const component = contentTypes.includes(selected) ? selected : contentTypes[0]
    const type = text(section.type)
    const layouts = COLLECTION_LAYOUTS[type] || ['list']
    const requested = String(stored?.layout || (type === 'carousel' ? 'carousel' : 'grid'))
    const layout = layouts.includes(requested) ? requested : layouts[0]
    const isCollection = Boolean(stored) || type === 'contentFeed'
    const selectedRecordIds = Array.isArray(stored?.selectedRecordIds)
      ? Array.from(new Set(stored!.selectedRecordIds.map((id) => Number(id)).filter((id) => Number.isSafeInteger(id) && id > 0))) : undefined
    const columns = [2, 3, 4].includes(Number(stored?.columns)) ? Number(stored?.columns) : [2, 3, 4].includes(Number(section.columns)) ? Number(section.columns) : 3
    const contentCollection = isCollection ? {
      enabled: type === 'contentFeed' ? stored?.enabled !== false : stored?.enabled === true,
      component,
      maxItems: type === 'cta' ? 1 : Math.max(1, Math.min(100, Number(stored?.maxItems) || 12)),
      layout,
      mobileLayout: ['auto', 'grid', 'carousel', 'list'].includes(String(stored?.mobileLayout)) ? stored?.mobileLayout : 'auto',
      mobileColumns: Number(stored?.mobileColumns) === 2 ? 2 : 1,
      columns,
      gap: Math.max(0, Math.min(64, Number.isFinite(Number(stored?.gap)) ? Number(stored?.gap) : 24)),
      viewportItems: Math.max(1, Math.min(12, Number(stored?.viewportItems) || 3)),
      ...(selectedRecordIds !== undefined ? { selectedRecordIds } : {}),
      showSearch: stored?.showSearch !== false, showCategoryFilter: stored?.showCategoryFilter !== false, showYearFilter: stored?.showYearFilter !== false,
    } : undefined
    return { ...section, sectionId, ...(type === 'contentFeed' ? { components: [component] } : {}), ...(contentCollection ? { contentCollection } : {}) }
  })
}

function timestampMs(value: unknown): number {
  if (value instanceof Date) return value.getTime()
  const raw = String(value ?? '').trim()
  if (!raw) return Number.NaN
  // mysql2 may return DATETIME(3) as either a Date or a UTC-looking SQL string.
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,6})?$/.test(raw)
    ? `${raw.replace(' ', 'T')}Z`
    : raw
  return Date.parse(normalized)
}

/**
 * Persist a page using the caller's transaction. The row lock makes the version
 * check, revision insert and write a single atomic operation. Navigation uses
 * this same executor so a page route and its nav row commit together.
 */
export async function savePageWithExecutor(
  execute: CmsDbExecutor,
  slug: string,
  value: ExternalValue,
  actorEmail?: string,
  expectedUpdatedAt?: string,
  preserveScaffold = false,
): Promise<string> {
  const rawValue = asRecord(value) ?? {}
  const { __cmsScaffold: _scaffold, ...editableValue } = rawValue
  const data = editableValue as Partial<PageData>
  const layerIssue = validatePageComponentLayers(slug, data.sections ?? [])
  if (layerIssue) throw new Error(layerIssue)
  const status = slug === '/' ? 'published' : data.status && ['draft', 'published', 'archived'].includes(data.status) ? data.status : 'published'
  const sortOrder = Number.isInteger(data.sortOrder) && Number(data.sortOrder) >= 0 ? Number(data.sortOrder) : 0
  const titleEn = data.title?.en || slug
  const titleBn = data.title?.bn || titleEn
  const sections = Array.isArray(data.sections) ? normalizeSections(slug, data.sections) : data.sections
  const stored = { ...editableValue, ...(preserveScaffold && _scaffold === true ? { __cmsScaffold: true } : {}), ...(sections ? { sections } : {}), slug, showContactMap: supportsLocationMap(slug) && data.showContactMap === true, status, sortOrder }
  const serialized = JSON.stringify(stored)

  // Create the row only when it does not exist. The no-op duplicate branch is
  // intentional: never replace an existing document before checking its version.
  await execute(sql`
    INSERT INTO pages (slug, title_en, title_bn, render_cache, status, sort_order, updated_at)
    VALUES (${slug}, ${titleEn}, ${titleBn}, ${serialized}, ${status}, ${sortOrder}, UTC_TIMESTAMP(3))
    ON DUPLICATE KEY UPDATE slug = pages.slug
  `)
  const locked = await execute(sql`SELECT id, render_cache, updated_at FROM pages WHERE slug = ${slug} LIMIT 1 FOR UPDATE`)
  const existing = locked.rows[0] as Row | undefined
  if (!existing) throw new Error(`Unable to lock page ${slug} for saving.`)
  const currentUpdatedAt = existing.updated_at
  if (expectedUpdatedAt) {
    const actualMs = timestampMs(currentUpdatedAt)
    const expectedMs = timestampMs(expectedUpdatedAt)
    if (!Number.isFinite(actualMs) || !Number.isFinite(expectedMs) || actualMs !== expectedMs) {
      throw new Error('CMS_CONFLICT')
    }
  }

  const pageId = Number(existing.id)
  const previousDocument = asRecord(existing.render_cache)
  const previousSerialized = previousDocument ? JSON.stringify(previousDocument) : String(existing.render_cache ?? '')
  if (existing.render_cache != null && previousSerialized !== serialized) {
    const versionResult = await execute(sql`SELECT COALESCE(MAX(version), 0) + 1 AS next_version FROM page_revisions WHERE page_id = ${pageId}`)
    const version = Number((versionResult.rows[0] as Row | undefined)?.next_version || 1)
    await execute(sql`
      INSERT INTO page_revisions (page_id, version, content, created_by)
      VALUES (${pageId}, ${version}, ${typeof existing.render_cache === 'string' ? existing.render_cache : JSON.stringify(existing.render_cache)}, ${actorEmail || null})
    `)
  }
  await execute(sql`
    UPDATE pages SET title_en = ${titleEn}, title_bn = ${titleBn},
      subtitle_en = ${data.subtitle?.en || null}, subtitle_bn = ${data.subtitle?.bn || null},
      meta_description_en = ${data.metaDescription?.en || null}, meta_description_bn = ${data.metaDescription?.bn || null},
      render_cache = ${serialized}, status = ${status}, sort_order = ${sortOrder},
      updated_at = GREATEST(UTC_TIMESTAMP(3), DATE_ADD(updated_at, INTERVAL 1000 MICROSECOND))
    WHERE id = ${pageId}
  `)
  const saved = await execute(sql`SELECT updated_at FROM pages WHERE id = ${pageId} LIMIT 1`)
  return iso((saved.rows[0] as Row | undefined)?.updated_at)
}

async function savePage(database: NonNullable<typeof db>, slug: string, value: ExternalValue, actorEmail?: string, expectedUpdatedAt?: string, preserveScaffold = false) {
  void database
  return withDbTransaction((execute) => savePageWithExecutor(execute, slug, value, actorEmail, expectedUpdatedAt, preserveScaffold))
}

/** Save `site-global` or `page:<slug>`. Throws `CMS_CONFLICT` when `expectedUpdatedAt` is stale. */
export async function saveDocument(key: string, value: ExternalValue, type: string, actorEmail?: string, expectedUpdatedAt?: string) {
  const database = db
  if (!database) throw new Error('DATABASE_URL is not configured')
  if (key === 'site-global') {
    const serialized = JSON.stringify(value ?? {})
    const updatedAt = await withDbTransaction(async (execute) => {
      await execute(sql`INSERT INTO site_global_state (id, value, updated_at) VALUES (1, '{}', UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE id = site_global_state.id`)
      const locked = await execute(sql`SELECT updated_at FROM site_global_state WHERE id = 1 LIMIT 1 FOR UPDATE`)
      const currentUpdatedAt = (locked.rows[0] as Row | undefined)?.updated_at
      if (expectedUpdatedAt) {
        const actualMs = timestampMs(currentUpdatedAt)
        const expectedMs = timestampMs(expectedUpdatedAt)
        if (!Number.isFinite(actualMs) || !Number.isFinite(expectedMs) || actualMs !== expectedMs) throw new Error('CMS_CONFLICT')
      }
      await execute(sql`UPDATE site_global_state SET value = ${serialized}, updated_at = GREATEST(UTC_TIMESTAMP(3), DATE_ADD(updated_at, INTERVAL 1000 MICROSECOND)) WHERE id = 1`)
      const saved = await execute(sql`SELECT updated_at FROM site_global_state WHERE id = 1 LIMIT 1`)
      return iso((saved.rows[0] as Row | undefined)?.updated_at)
    })
    revalidatePath('/', 'layout')
    revalidateTag(CONTENT_CACHE_TAG, { expire: 0 })
    return { updatedAt }
  }
  if (key.startsWith('page:')) {
    const slug = resolvePagePath(key.slice('page:'.length))
    const preserveStarter = asRecord(value)?.__cmsScaffold === true
    const updatedAt = await savePage(database, slug, value, actorEmail, expectedUpdatedAt, preserveStarter)
    revalidatePage(slug)
    return { updatedAt }
  }
  throw new Error(`Unsupported CMS document type: ${type}`)
}

export async function deleteDocument(key: string) {
  const database = db
  if (!database) throw new Error('DATABASE_URL is not configured')
  if (key === 'site-global') {
    await withDbRetry(() => database.execute(sql`DELETE FROM site_global_state WHERE id = 1`))
    return
  }
  if (key.startsWith('page:')) {
    const requested = key.slice('page:'.length)
    const canonical = resolvePagePath(requested)
    const aliases = Object.keys(LEGACY_ROUTE_ALIASES).filter((alias) => resolvePagePath(alias) === canonical)
    const candidates = Array.from(new Set([requested, canonical, ...aliases]))
    await withDbRetry(() => database.execute(sql`DELETE FROM pages WHERE slug IN (${sql.join(candidates.map((slug) => sql`${slug}`), sql`, `)})`))
    revalidatePage(canonical)
    return
  }
  throw new Error('Unsupported CMS document key.')
}

export { CONTENT_COLLECTION_ROUTES }
