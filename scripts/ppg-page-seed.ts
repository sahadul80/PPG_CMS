import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

type Bi = { en: string; bn: string }
type PageSeed = { slug: string; title: string; sections: Array<{ heading?: string; eyebrow?: string; body: string[]; images: Array<{ src: string; alt: string }>; links?: Array<{ href: string; label: string }>; videos?: Array<{ src: string; title?: string }> }> }
type ServiceSeed = {
  id: string; number?: string; name: string; tagline?: string; description?: string; goal?: string; commitment?: string;
  image?: string; imageAlt?: string; features?: string[]; audiences?: string[]; sectors?: string[];
}
type VisaCategorySeed = { type: string; subtypes: Array<{ name: string; description?: string; eligibility?: string; processing_time?: string; validity?: string; image?: { path: string; alt?: string } }> }
type SeedArgs = { database: any; sql: any; siteId: number; services: ServiceSeed[]; visaCategories: VisaCategorySeed[]; slugifyVisaCategory: (value: string) => string; company: { name: string; location: string; phone: string; strapline?: string; introduction?: string; mission?: string }; contactEmails: Array<{ id: string; email: string; label?: string }> }
const bi = (en: string): Bi => ({ en, bn: '' })
const collection = (component: string, maxItems = 12, columns: 2 | 3 | 4 = 3) => ({
  enabled: true, component, maxItems, layout: 'grid', mobileLayout: 'auto', mobileColumns: 1,
  columns, gap: 24, viewportItems: columns, showSearch: false, showCategoryFilter: false, showYearFilter: false,
})
const titleFromSlug = (slug: string) => slug.split('/').filter(Boolean).at(-1)?.replace(/[-_&]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Home'
const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''
const normalizeCopy = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const PLACEHOLDER_COPY = /(?:will be updated soon|page will be updated|edit this page in cms|add this page content in cms|coming soon|content will be added soon)/i
const BREADCRUMB_COPY = new Set(['home', 'about', 'services', 'service', 'community', 'careers', 'career', 'contact', 'news', 'our approach', 'visa processing', 'resources', 'team'])
function isPlaceholderCopy(value: unknown): boolean {
  return typeof value === 'string' && PLACEHOLDER_COPY.test(value.trim())
}
function cleanCatalogLines(values: unknown, slug: string, heading = ''): { eyebrow: string; body: string[] } {
  const raw = Array.isArray(values) ? values.map(text).filter(Boolean) : []
  const routeParts = new Set(slug.split('/').filter(Boolean).map((part) => normalizeCopy(part.replace(/-/g, ' '))))
  const headingParts = new Set(heading.split(/[.!?]+/).map(normalizeCopy).filter(Boolean))
  const filtered = raw.filter((line, index) => {
    const key = normalizeCopy(line)
    if (!key || isPlaceholderCopy(line)) return false
    if (index < 4 && (BREADCRUMB_COPY.has(key) || routeParts.has(key))) return false
    if (key === normalizeCopy(heading) || headingParts.has(key)) return false
    return true
  })
  let eyebrow = ''
  const eyebrowIndex = filtered.findIndex((line, index) => index < 2 && line.length <= 110 && /^[A-Z0-9][A-Z0-9 .·&/–—-]+$/.test(line))
  if (eyebrowIndex >= 0) eyebrow = filtered.splice(eyebrowIndex, 1)[0]
  return { eyebrow, body: filtered }
}
function hasSubstantivePageSections(sections: Array<Record<string, any>>): boolean {
  const visit = (value: unknown, key = ''): boolean => {
    if (typeof value === 'string') {
      const clean = value.trim()
      if (!clean || isPlaceholderCopy(clean)) return false
      const normalized = normalizeCopy(clean)
      if (BREADCRUMB_COPY.has(normalized)) return false
      if (/^(home|about|services|community|careers|contact)(?:\s*[|>/»-]\s*(home|about|services|community|careers|contact))*$/i.test(clean)) return false
      if (key === 'href' || key === 'src' || key === 'poster' || key === 'embedUrl' || key === 'sourceUrl') return Boolean(clean)
      return clean.length >= 18
    }
    if (Array.isArray(value)) return value.some((entry) => visit(entry, key))
    if (value && typeof value === 'object') return Object.entries(value as Record<string, unknown>)
      .filter(([childKey]) => !['sectionId', 'type', 'visible', 'homeComponent', 'contentCollection', 'sortOrder', 'variant'].includes(childKey))
      .some(([childKey, child]) => visit(child, childKey))
    return false
  }
  return sections.some((section) => visit(section))
}
function decodeDocument(value: unknown): Record<string, any> | null {
  if (typeof value === 'string') {
    try { const parsed = JSON.parse(value); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null } catch { return null }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : null
}
function hasMeaningfulValue(value: unknown): boolean {
  if (typeof value === 'string') return Boolean(value.trim()) && !/^(edit this page in cms|add this page content in cms)$/i.test(value.trim())
  if (Array.isArray(value)) return value.some(hasMeaningfulValue)
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return Object.entries(record).some(([key, entry]) => !['visible', 'sectionId', 'mode', 'action'].includes(key) && hasMeaningfulValue(entry))
  }
  return false
}

function hasStoredValue(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return Boolean(value.trim()) && !isPlaceholderCopy(value)
  if (typeof value === 'number' || typeof value === 'boolean') return true
  if (Array.isArray(value)) return value.length > 0 && value.some(hasStoredValue)
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).some(hasStoredValue)
  return false
}
function mergeSeedDefaults(defaultValue: any, savedValue: any): any {
  if (!hasStoredValue(savedValue)) return defaultValue
  if (defaultValue && savedValue && typeof defaultValue === 'object' && typeof savedValue === 'object' && !Array.isArray(defaultValue) && !Array.isArray(savedValue)) {
    const merged: Record<string, unknown> = { ...defaultValue, ...savedValue }
    for (const key of Object.keys(defaultValue)) merged[key] = mergeSeedDefaults(defaultValue[key], savedValue[key])
    return merged
  }
  return savedValue
}
function mergeHomepageSection(defaultSection: Record<string, any>, savedSection: Record<string, any>): Record<string, any> {
  const merged: Record<string, any> = { ...defaultSection, ...savedSection }
  for (const key of Object.keys(defaultSection)) merged[key] = mergeSeedDefaults(defaultSection[key], savedSection[key])
  // Structural fields always follow the current PPG section registry; authored
  // field values and custom extension fields are retained above.
  merged.type = defaultSection.type
  merged.sectionId = defaultSection.sectionId
  merged.homeComponent = defaultSection.homeComponent
  return merged
}
function isEmptyRichTextScaffold(section: Record<string, any>): boolean {
  if (section.type !== 'richText') return false
  const hasCopy = ['eyebrow', 'heading', 'body', 'image', 'primary', 'secondary'].some((key) => hasMeaningfulValue(section[key]))
  return !hasCopy
}
function isReplaceableDocument(value: unknown): boolean {
  const doc = decodeDocument(value)
  if (!doc || !Array.isArray(doc.sections)) return true
  if (doc.__cmsScaffold === true || doc.sections.length === 0) return true
  // Breadcrumb strings, empty headings and old “will be updated soon” notices
  // are not real page content. Treat these documents as untouched scaffolds so
  // the route catalogue can restore the existing PPG page copy and sections.
  if (!hasSubstantivePageSections(doc.sections as Array<Record<string, any>>)) return true
  if (doc.sections.length === 1 && isEmptyRichTextScaffold(doc.sections[0])) return true
  return false
}
function liveFeed(component: string, heading: string, sectionId: string, maxItems = 12) {
  return {
    type: 'contentFeed', visible: true, sectionId, heading: bi(heading), eyebrow: bi('LIVE WEBSITE CONTENT'),
    components: [component], items: [], columns: 3,
    contentCollection: collection(component, maxItems, 3),
  }
}
function staticSections(route: PageSeed, slug: string): Array<Record<string, any>> {
  return route.sections.flatMap((section, index) => {
    const sectionHeading = text(section.heading)
    const cleaned = cleanCatalogLines(section.body, slug, sectionHeading)
    const body = cleaned.body.map((entry) => bi(entry))
    const eyebrow = text(section.eyebrow) || cleaned.eyebrow
    const images = (section.images || []).filter((image) => image?.src?.startsWith('/'))
    const firstImage = images[0]
    const result: Array<Record<string, any>> = []
    if (body.length || firstImage?.src) result.push({
      type: 'richText', visible: true, sectionId: `${slug.replace(/[^a-z0-9]+/gi, '-')}-section-${index + 1}`,
      ...(eyebrow ? { eyebrow: bi(eyebrow) } : {}),
      ...(sectionHeading ? { heading: bi(sectionHeading) } : {}),
      body,
      ...(firstImage?.src ? { image: { src: firstImage.src, alt: bi(text(firstImage.alt) || sectionHeading || titleFromSlug(slug)) } } : {}),
    })
    const additionalImages = images.slice(1)
    if (additionalImages.length) result.push({
      type: 'gallery', visible: true, sectionId: `${slug.replace(/[^a-z0-9]+/gi, '-')}-gallery-${index + 1}`,
      heading: bi(sectionHeading ? `${sectionHeading} — gallery` : 'Image gallery'), columns: 3,
      items: additionalImages.map((image) => ({ src: image.src, alt: bi(text(image.alt) || sectionHeading || titleFromSlug(slug)) })),
    })
    const links = (section.links || []).filter((link) => link?.href && (/^(https?:\/\/|mailto:|tel:)/i.test(link.href) || (link.href.startsWith('/') && !link.href.startsWith('//'))))
    if (links.length === 1 || links.length === 2) result.push({
      type: 'cta', visible: true, sectionId: `${slug.replace(/[^a-z0-9]+/gi, '-')}-links-${index + 1}`,
      heading: bi(sectionHeading || 'Explore further'), body: bi(''),
      primary: { label: bi(links[0].label), href: links[0].href },
      ...(links[1] ? { secondary: { label: bi(links[1].label), href: links[1].href } } : {}),
    })
    else if (links.length > 2) result.push({
      type: 'cards', visible: true, sectionId: `${slug.replace(/[^a-z0-9]+/gi, '-')}-links-${index + 1}`,
      heading: bi(sectionHeading || 'Explore further'), columns: 3,
      items: links.map((link) => ({ title: bi(link.label), body: bi(''), href: link.href })),
    })
    for (const [videoIndex, video] of (section.videos || []).entries()) {
      const src = video.src || ''
      const isEmbed = /youtube\.com|youtu\.be|vimeo\.com/i.test(src)
      result.push({
        type: 'video', visible: true, sectionId: `${slug.replace(/[^a-z0-9]+/gi, '-')}-video-${index + 1}-${videoIndex + 1}`,
        heading: bi(text(video.title) || sectionHeading || 'Video'), body: bi(''), poster: '',
        ...(isEmbed ? { embedUrl: src } : { sourceUrl: src }),
      })
    }
    return result
  })
}

function createServicePage(service: ServiceSeed) {
  const slug = `/services/${service.id}`
  const features = (service.features || []).filter(Boolean)
  const audiences = (service.audiences || []).filter(Boolean)
  const sections: any[] = [
    {
      type: 'richText', visible: true, sectionId: 'service-overview', eyebrow: bi(`SERVICE ${service.number || ''}`.trim()),
      heading: bi(service.name), body: [bi(service.tagline || ''), bi(service.description || '')].filter((item) => item.en),
      ...(service.image ? { image: { src: service.image, alt: bi(service.imageAlt || service.name) } } : {}),
    },
    {
      type: 'cards', visible: true, sectionId: 'service-inclusions', eyebrow: bi('WHAT THE SERVICE INCLUDES'),
      heading: bi('Practical support and delivery'), columns: 3,
      items: features.map((feature, index) => ({ title: bi(feature), tag: bi(String(index + 1).padStart(2, '0')) })),
    },
    {
      type: 'cards', visible: true, sectionId: 'service-audiences', eyebrow: bi('WHO WE SUPPORT'),
      heading: bi('People and organisations we work with'), columns: 3,
      items: audiences.map((audience) => ({ title: bi(audience) })),
    },
    {
      type: 'richText', visible: true, sectionId: 'service-commitment', eyebrow: bi('OUR COMMITMENT'),
      heading: bi('Clear, considered and dependable'), body: [bi(service.commitment || ''), bi(service.goal || '')].filter((item) => item.en),
    },
    liveFeed('service', 'Related service areas', 'service-related-items', 12),
    {
      type: 'cta', visible: true, sectionId: 'service-contact-cta', heading: bi('Let’s discuss how we can support you'),
      body: bi('Tell us about your requirement and our team will help identify appropriate next steps.'),
      primary: { label: bi('Enquire about this service'), href: `/contact?service=${encodeURIComponent(service.name)}` },
      secondary: { label: bi('Explore all services'), href: '/services' },
    },
  ]
  return { slug, title: bi(service.name), subtitle: bi(service.tagline || ''), heroImage: service.image || '', status: 'published', sortOrder: Number(service.number || 0), sections }
}
function createVisaCategoryPage(category: VisaCategorySeed, slugify: (value: string) => string) {
  const slug = `/services/visa-processing/${slugify(category.type)}`
  const items = category.subtypes.map((subtype) => ({
    title: bi(subtype.name),
    body: bi([subtype.description, subtype.eligibility ? `General eligibility notes: ${subtype.eligibility}` : '', subtype.processing_time ? `Processing time: ${subtype.processing_time}` : '', subtype.validity ? `Validity: ${subtype.validity}` : ''].filter(Boolean).join('\n\n')),
    image: subtype.image?.path ? { src: subtype.image.path, alt: bi(subtype.image.alt || subtype.name) } : undefined,
    tag: bi('Visa information'), href: `/contact?service=${encodeURIComponent(`Visa processing – ${subtype.name}`)}`,
  }))
  return {
    slug, title: bi(category.type), subtitle: bi('Information about visa routes and application support.'), status: 'published', sortOrder: 0,
    sections: [
      { type: 'richText', visible: true, sectionId: 'visa-category-intro', eyebrow: bi('UK VISA INFORMATION LIBRARY'), heading: bi(category.type), body: [bi('Explore the listed visa routes and contact our team for support organising application information. Requirements can change and should always be checked against current official guidance.')] },
      { type: 'cards', visible: true, sectionId: 'visa-category-routes', eyebrow: bi('AVAILABLE ROUTE INFORMATION'), heading: bi('Visa routes in this category'), columns: 2, items },
      { type: 'richText', visible: true, sectionId: 'visa-category-disclaimer', heading: bi('Check current official requirements'), body: [bi('Immigration rules, eligibility criteria, fees and processing times can change. This information is general and does not guarantee eligibility or an immigration outcome. Check current requirements with the UK government before applying.') , bi('Official guidance: https://www.gov.uk/browse/visas-immigration')] },
      { type: 'cta', visible: true, sectionId: 'visa-category-contact', heading: bi('Need help understanding the next steps?'), body: bi('Contact People Pulse Global to discuss your enquiry and the scope of application support available.'), primary: { label: bi('Contact our team'), href: `/contact?service=${encodeURIComponent(`Visa processing – ${category.type}`)}` } },
    ],
  }
}
async function savePageIfReplaceable(database: any, sql: any, siteId: number, page: Record<string, any>) {
  const slug = String(page.slug)
  const existingResult = await database.execute(sql`SELECT id, render_cache, status, sort_order FROM pages WHERE site_id = ${siteId} AND slug = ${slug} LIMIT 1`)
  const existing = existingResult.rows?.[0] as Record<string, any> | undefined
  if (existing && !isReplaceableDocument(existing.render_cache)) return false
  const serialized = JSON.stringify({ ...page, slug, status: existing?.status || page.status || 'published', sortOrder: Number(existing?.sort_order ?? page.sortOrder ?? 0) })
  if (existing) {
    await database.execute(sql`UPDATE pages SET title_en = ${page.title?.en || titleFromSlug(slug)}, title_bn = '', subtitle_en = ${page.subtitle?.en || null}, subtitle_bn = NULL, render_cache = ${serialized}, status = ${existing.status || page.status || 'published'}, sort_order = ${Number(existing.sort_order ?? page.sortOrder ?? 0)}, updated_at = GREATEST(UTC_TIMESTAMP(3), DATE_ADD(updated_at, INTERVAL 1000 MICROSECOND)) WHERE id = ${Number(existing.id)} AND site_id = ${siteId}`)
  } else {
    await database.execute(sql`INSERT INTO pages (slug, title_en, title_bn, subtitle_en, subtitle_bn, render_cache, status, sort_order, updated_at, site_id) VALUES (${slug}, ${page.title?.en || titleFromSlug(slug)}, '', ${page.subtitle?.en || null}, NULL, ${serialized}, ${page.status || 'published'}, ${Number(page.sortOrder || 0)}, UTC_TIMESTAMP(3), ${siteId})`)
  }
  return true
}

const MANAGED_HOME_SECTION_IDS = new Set([
  'home-hero-slides', 'home-company-facts', 'home-visa-feature', 'home-service-highlights',
  'home-company-introduction', 'home-service-areas', 'home-sectors', 'home-operations',
  'home-community-initiatives', 'home-news-rail', 'home-case-studies-gallery', 'home-mission-vision-values', 'home-working-principles', 'home-contact-cta', 'home-contact-form',
  // IDs from the previous starter composition, retained for content-preserving upgrades.
  'home-visa-feature-action',
])

async function saveHomepageDocument(database: any, sql: any, siteId: number, page: Record<string, any>) {
  const existingResult = await database.execute(sql`SELECT id, title_en, subtitle_en, render_cache, status, sort_order FROM pages WHERE site_id = ${siteId} AND slug = '/' LIMIT 1`)
  const existing = existingResult.rows?.[0] as Record<string, any> | undefined
  if (!existing) return savePageIfReplaceable(database, sql, siteId, page)
  const previous = decodeDocument(existing.render_cache)
  const rawPreviousSections = Array.isArray(previous?.sections) ? previous.sections as Array<Record<string, any>> : []
  // Archive(8) used these PPG-specific section identities. Normalize them to the
  // current presets without dropping their text, images, cards, links or ordering.
  const legacyHomeComponentAliases: Record<string, string> = {
    impactCards: 'services',
    developmentAreas: 'sectors',
  }
  const previousSections = rawPreviousSections.map((section) => {
    const legacyComponent = text(section.homeComponent)
    const heading = text(section.heading?.en || section.heading)
    const sectionId = text(section.sectionId)
    // A prior compatibility patch incorrectly folded Portfolio-backed Mission,
    // Vision & Values into the Reasons renderer. Recover only sections with a
    // clear MVV marker; a normal Reasons section is never reclassified.
    const wasPortfolioMvv = legacyComponent === 'why' && (
      section.dataSource === 'portfolio-mvv'
      || /mission[\s&/-]*vision[\s&/-]*values/i.test(heading)
      || /mission[-_ ]vision[-_ ]values/i.test(sectionId)
    )
    if (wasPortfolioMvv) return { ...section, homeComponent: 'missionVisionValues' }
    const normalizedComponent = legacyHomeComponentAliases[legacyComponent]
    return normalizedComponent ? { ...section, homeComponent: normalizedComponent } : section
  })
  const recognisedHomeSections = previousSections.filter((section) => MANAGED_HOME_SECTION_IDS.has(text(section.sectionId))).length
  // Older seed versions did not carry a marker. Recognise their homepage even
  // when an administrator has already inserted a few custom sections, so the
  // design migration can preserve those sections in their existing positions.
  const looksLikeLegacyHome = previousSections.length >= 5
    && recognisedHomeSections >= 5
    && recognisedHomeSections / previousSections.length >= 0.6
  // The root page is the canonical public template surface. Even when it was
  // originally authored before the managed marker existed, merge only missing
  // template sections into it. Existing section copy, imagery, visibility and
  // ordering are retained by the keyed merge below.
  const isManagedHome = previous?.__ppgSeedManaged === true || looksLikeLegacyHome || rawPreviousSections.length > 0
  if (!isManagedHome && !isReplaceableDocument(existing.render_cache)) return false
  // Upgrade any older template seed once, and repair a later seed if its
  // required homepage UI sections were deleted or the entire core was hidden.
  // Ordinary per-section visibility edits remain authoritative unless all core
  // sections have become hidden together (the failure mode from earlier builds).
  const previousVersion = Number(previous?.__ppgSeedVersion || 0)
  const coreTemplateSectionIds = new Set([
    'home-hero-slides',
    'home-service-areas',
    'home-working-principles',
    'home-mission-vision-values',
    'home-contact-form',
  ])
  const previousBySectionId = new Map(previousSections.map((section) => [text(section.sectionId), section]))
  const missingCoreSections = [...coreTemplateSectionIds].filter((id) => !previousBySectionId.has(id))
  const hiddenCoreSections = [...coreTemplateSectionIds].filter((id) => previousBySectionId.get(id)?.visible === false)
  const coreCompletelyHidden = hiddenCoreSections.length === coreTemplateSectionIds.size
  const hasLandingContent = previousSections.some((section) =>
    ['eyebrow', 'heading', 'body', 'lead', 'items', 'image', 'poster', 'embedUrl', 'sourceUrl', 'headers', 'rows']
      .some((key) => hasMeaningfulValue(section[key]))
  )
  const emptyManagedHome = previousSections.length === 0 || !hasLandingContent
  const needsCoreUiRepair = missingCoreSections.length > 0 || coreCompletelyHidden
  if (isManagedHome && previousVersion >= 18 && !emptyManagedHome && !needsCoreUiRepair) return false

  const defaults = Array.isArray(page.sections) ? page.sections as Array<Record<string, any>> : []
  const previousById = new Map<string, Record<string, any>>()
  const previousByComponent = new Map<string, Record<string, any>>()
  for (const section of previousSections) {
    const id = text(section.sectionId)
    const component = text(section.homeComponent)
    if (id) previousById.set(id, section)
    if (component && !previousByComponent.has(component)) previousByComponent.set(component, section)
  }
  const currentIds = new Set(defaults.map((section) => text(section.sectionId)).filter(Boolean))
  const defaultIdByComponent = new Map<string, string>()
  for (const section of defaults) {
    const component = text(section.homeComponent)
    const id = text(section.sectionId)
    if (component && id) defaultIdByComponent.set(component, id)
  }
  const mergedById = new Map<string, Record<string, any>>()
  const consumedPreviousSections = new Set<Record<string, any>>()
  for (const section of defaults) {
    const id = text(section.sectionId)
    const component = text(section.homeComponent)
    const saved = previousById.get(id) || (component ? previousByComponent.get(component) : undefined)
    if (!saved) { mergedById.set(id, section); continue }
    consumedPreviousSections.add(saved)
    const { type: _oldType, sectionId: _oldSectionId, homeComponent: _oldHomeComponent, ...savedFields } = saved
    mergedById.set(id, mergeHomepageSection(section, savedFields))
  }

  // The old starter rendered the visa CTA as its own section. The restored
  // design places that button inside the visa feature, so carry administrator
  // edits over before retiring the legacy section ID.
  const legacyVisaAction = previousById.get('home-visa-feature-action')
  const visaFeature = mergedById.get('home-visa-feature')
  if (legacyVisaAction && visaFeature) {
    const existingButton = visaFeature.buttonConfig && typeof visaFeature.buttonConfig === 'object' ? visaFeature.buttonConfig : {}
    const legacyButton = legacyVisaAction.buttonConfig && typeof legacyVisaAction.buttonConfig === 'object' ? legacyVisaAction.buttonConfig : {}
    const legacyPrimary = legacyVisaAction.primary && typeof legacyVisaAction.primary === 'object' ? legacyVisaAction.primary : {}
    const hasSavedLegacyButton = Boolean(legacyButton.label || legacyButton.href || legacyPrimary.label || legacyPrimary.href)
    if (hasSavedLegacyButton) {
      visaFeature.buttonConfig = {
        ...existingButton,
        ...legacyButton,
        label: legacyButton.label || legacyPrimary.label || existingButton.label,
        href: legacyButton.href || legacyPrimary.href || existingButton.href,
        action: legacyButton.action || legacyPrimary.action || existingButton.action,
        visible: legacyButton.visible === false || legacyVisaAction.visible === false ? false : existingButton.visible !== false,
      }
    }
  }

  // Keep the order of existing managed and administrator-added sections from
  // the saved page. New starter sections are inserted next to the closest
  // known starter section instead of moving all custom sections to the end.
  const mergedSections: Array<Record<string, any>> = []
  const emitted = new Set<string>()
  // Donation was never part of the PPG public homepage. Legacy PPG aliases are
  // normalized above and retained so their original UI/content is not lost.
  const retiredTemplateComponents = new Set(['donate'])
  for (const section of previousSections) {
    if (retiredTemplateComponents.has(text(section.homeComponent))) continue
    const id = text(section.sectionId)
    if (consumedPreviousSections.has(section)) {
      const targetId = (id && currentIds.has(id) ? id : defaultIdByComponent.get(text(section.homeComponent))) || ''
      if (targetId && !emitted.has(targetId)) mergedSections.push(mergedById.get(targetId)!)
      if (targetId) emitted.add(targetId)
      continue
    }
    if (id && currentIds.has(id)) {
      if (!emitted.has(id)) mergedSections.push(mergedById.get(id)!)
      emitted.add(id)
      continue
    }
    if (!id || !MANAGED_HOME_SECTION_IDS.has(id)) mergedSections.push(section)
  }
  for (let index = 0; index < defaults.length; index++) {
    const section = defaults[index]
    const id = text(section.sectionId)
    if (!id || emitted.has(id)) continue
    let insertAt = -1
    for (let nextIndex = index + 1; nextIndex < defaults.length; nextIndex++) {
      const nextId = text(defaults[nextIndex].sectionId)
      if (nextId && emitted.has(nextId)) {
        insertAt = mergedSections.findIndex((candidate) => text(candidate.sectionId) === nextId)
        if (insertAt >= 0) break
      }
    }
    if (insertAt < 0) {
      for (let previousIndex = index - 1; previousIndex >= 0; previousIndex--) {
        const previousId = text(defaults[previousIndex].sectionId)
        if (previousId && emitted.has(previousId)) {
          const previousPosition = mergedSections.findIndex((candidate) => text(candidate.sectionId) === previousId)
          if (previousPosition >= 0) insertAt = previousPosition + 1
          break
        }
      }
    }
    if (insertAt < 0) insertAt = mergedSections.length
    mergedSections.splice(insertAt, 0, mergedById.get(id) || section)
    emitted.add(id)
  }
  // v18 keeps the supplied-template order and repairs the hero-only failure
  // from earlier packages: all managed landing sections are enabled once during
  // this upgrade. Authored copy/media and custom sections remain intact; after
  // the migration, administrators can hide individual sections normally.
  const templateOrder = new Map<string, number>()
  defaults.forEach((section, index) => { const id = text(section.sectionId); if (id) templateOrder.set(id, index) })
  const templateSections = mergedSections
    .filter((section) => templateOrder.has(text(section.sectionId)))
    .sort((a, b) => (templateOrder.get(text(a.sectionId)) ?? 9999) - (templateOrder.get(text(b.sectionId)) ?? 9999))
  const customSections = mergedSections.filter((section) => !templateOrder.has(text(section.sectionId)))
  const orderedSections = [...templateSections, ...customSections]
  // The v17 rule only repaired the page when every core section was hidden.
  // It missed partially-hidden/hero-only homepages. v18 therefore restores every
  // managed homepage section once, while leaving custom sections untouched.
  const restoreManagedVisibility = previousVersion < 18
  const recoveredSections = orderedSections.map((section) =>
    restoreManagedVisibility && MANAGED_HOME_SECTION_IDS.has(text(section.sectionId))
      ? { ...section, visible: true }
      : section,
  )
  const migratedStatus = previousVersion < 17 ? 'published' : (existing.status || page.status || 'published')
  const serialized = JSON.stringify({
    ...page,
    ...(previous || {}),
    slug: '/',
    status: migratedStatus,
    showPageHero: false,
    __ppgSeedManaged: true,
    __ppgSeedVersion: 18,
    sections: recoveredSections,
  })
  const previousTitle = decodeDocument(previous?.title) || {}
  const previousSubtitle = decodeDocument(previous?.subtitle) || {}
  const titleEn = text(previousTitle.en) || text(existing.title_en) || page.title?.en || 'People Pulse Global Ltd'
  const subtitleEn = text(previousSubtitle.en) || text(existing.subtitle_en) || page.subtitle?.en || null
  await database.execute(sql`UPDATE pages SET title_en = ${titleEn}, title_bn = '', subtitle_en = ${subtitleEn}, subtitle_bn = NULL, render_cache = ${serialized}, status = ${migratedStatus}, sort_order = ${Number(existing.sort_order ?? page.sortOrder ?? 0)}, updated_at = GREATEST(UTC_TIMESTAMP(3), DATE_ADD(updated_at, INTERVAL 1000 MICROSECOND)) WHERE id = ${Number(existing.id)} AND site_id = ${siteId}`)
  return true
}

/**
 * One-time migration from the original React route files into Page Builder.
 * Only missing or explicitly untouched scaffold rows are upgraded; any page
 * edited by an administrator is preserved on every subsequent seed.
 */
function legacyRouteSections(slug: string, args: SeedArgs): Array<Record<string, any>> {
  const info = (heading: string, body: string[], id = 'page-introduction') => ({
    type: 'richText', visible: true, sectionId: id, heading: bi(heading), body: body.filter(Boolean).map(bi),
  })
  const contactCta = (title = 'Talk to our team') => ({
    type: 'cta', visible: true, sectionId: 'page-contact-cta', heading: bi(title),
    body: bi('Contact People Pulse Global Ltd to discuss your requirements and the appropriate next steps.'),
    primary: { label: bi('Contact us'), href: '/contact' },
    secondary: { label: bi('Explore services'), href: '/services' },
  })
  const companyIntro = args.company.introduction || `${args.company.name} is a UK-based company delivering recruitment, temporary staffing, commercial cleaning, visa application support and business support services.`
  const mission = args.company.mission || 'Our mission is to provide dependable services, build lasting partnerships and create positive opportunities for individuals, businesses and communities.'
  if (slug === '/pages/about/who-we-are') return [
    info('About People Pulse Global', [companyIntro, mission]),
    { type: 'cards', visible: true, sectionId: 'company-service-pillars', eyebrow: bi('OUR SERVICE AREAS'), heading: bi('Professional support across connected service areas'), columns: 3, items: (args.services || []).map((service) => ({ title: bi(service.name), body: bi(service.tagline || service.description || ''), href: `/services/${service.id}` })) },
    contactCta('Start a conversation with People Pulse Global'),
  ]
  if (slug === '/pages/about/chairman-message' || slug === '/pages/about/ceo-message' || slug === '/pages/about/cco-message') {
    const office = slug.includes('chairman') ? 'Chairperson' : slug.includes('ceo') ? 'Chief Executive Officer' : 'Chief Commercial Officer'
    return [info(`${office} message`, [`An approved statement from the ${office} will be published here when it is available. The company does not publish attributed leadership messages without formal approval.`])]
  }
  if (slug === '/pages/about/recognition') return [
    info('Verified recognition and credentials', ['This page is reserved for verified awards, certificates, accreditations and formal recognition. Only items supported by evidence and approved for publication should appear here.']),
    { type: 'reports', visible: true, sectionId: 'recognition-records', eyebrow: bi('APPROVED DOCUMENTS'), heading: bi('Credentials and published resources'), items: [] },
  ]
  if (slug === '/pages/services/end-to-end') return [
    info('Coordinated support from enquiry to delivery', [
      'People Pulse Global coordinates practical support across recruitment, temporary staffing, commercial cleaning, visa application support and business services.',
      'The scope, responsibilities, timelines and next steps are discussed with each client before work begins. Delivery is subject to agreed requirements and applicable rules.',
    ]), contactCta('Discuss an end-to-end service requirement'),
  ]
  if (slug.startsWith('/pages/events/')) {
    const label = titleFromSlug(slug)
    return [
      info(label, ['This page displays event and activity updates approved by People Pulse Global Ltd. Event details are published through the Projects collection when the activity, date and supporting information have been confirmed.']),
      { type: 'contentFeed', visible: true, sectionId: `${slug.replace(/[^a-z0-9]+/gi, '-')}-project-feed`, eyebrow: bi('APPROVED EVENT UPDATES'), heading: bi('Events and activities'), components: ['project'], items: [], columns: 3, contentCollection: collection('project', 16, 3) },
    ]
  }
  if (slug === '/pages/study/find-a-course' || slug === '/pages/study/find-university') return [
    info(slug.endsWith('find-a-course') ? 'Course enquiries and study planning' : 'University enquiries and study planning', [
      'People Pulse Global can discuss study-related enquiries and help applicants organise information about their intended course or education provider.',
      'Course availability, entry criteria, fees and admission decisions are determined by the relevant institution. Applicants should confirm current details directly with the provider before making commitments.',
    ]), contactCta('Discuss a study enquiry'),
  ]
  if (slug === '/pages/study/scholarships') return [
    info('Scholarship information', ['Scholarship availability, eligibility, application requirements and deadlines are set by each university or funding organisation. Applicants should verify current information with the awarding body. People Pulse Global can discuss general study-planning enquiries and help organise next-step information.']),
    contactCta('Discuss a study-planning enquiry'),
  ]
  if (slug === '/pages/study/university-ranking') return [
    info('University information and comparison', ['University rankings are published by independent organisations and can differ according to their methodology, subject coverage and publication year. Applicants should consider course content, entry requirements, cost, location and official institution information rather than relying on a ranking alone.']),
    contactCta('Discuss your education plans'),
  ]
  if (slug === '/pages/study/help-support') return [
    info('Study application help and support', ['Our team can discuss study-related enquiries, the information applicants may need to organise and the appropriate next steps. Admission decisions remain with the education provider, and visa decisions remain with the relevant authorities.']),
    contactCta('Contact the support team'),
  ]
  if (slug === '/pages/about/achievements') return [info('Company achievements', ['Verified company achievements and measurable outcomes are displayed here when supporting records have been approved for publication.'])]
  if (slug === '/pages/blogs-news/blogs') return [info('Insights and articles', ['Read approved articles and practical updates from People Pulse Global. New items are published through the News collection.'])]
  if (slug === '/pages/blogs-news/news') return [info('Company news and updates', ['Company announcements and verified updates are published here through the News collection.'])]
  if (slug === '/pages/branches/global' || slug === '/pages/branches/uk-office') return [
    info(slug.endsWith('uk-office') ? 'United Kingdom office' : 'Global locations', ['Verified office and branch information is managed in this page section. Add a location only after its address and contact details have been confirmed.']),
    { type: 'contact', visible: true, sectionId: 'branch-location-directory', heading: bi('Office and branch locations'), address: bi(''), phones: [], emails: [], locations: [] },
  ]
  if (slug === '/pages/about/testimonials') return [info('Client stories and feedback', ['We value feedback from people and organisations who work with People Pulse Global Ltd. Only feedback approved for publication should be displayed. Verified stories can be managed through the Success Stories collection.'])]
  return []
}

export async function seedPpgPageDocuments(args: SeedArgs) {
  const catalogPath = resolve(process.cwd(), 'src/app/lib/ppg-route-seed-catalog.json')
  const catalog = JSON.parse(await readFile(catalogPath, 'utf8')) as PageSeed[]
  let imported = 0
  let preserved = 0
  const feedByRoute: Record<string, Array<{ component: string; heading: string; id: string }>> = {
    '/services': [{ component: 'service', heading: 'Our services', id: 'services-live-collection' }],
    '/community': [{ component: 'project', heading: 'Community initiatives', id: 'community-live-collection' }],
    '/careers': [{ component: 'job', heading: 'Current vacancies', id: 'careers-live-collection' }],
    '/about/service-approach': [{ component: 'operation', heading: 'How we work', id: 'service-approach-live-collection' }],
    '/pages/about/testimonials': [{ component: 'success-story', heading: 'Client stories and feedback', id: 'testimonials-live-collection' }],
    '/pages/about/achievements': [{ component: 'stat', heading: 'Company achievements', id: 'achievements-live-collection' }],
    '/pages/blogs-news/blogs': [{ component: 'news', heading: 'Latest articles', id: 'blogs-live-collection' }],
    '/pages/blogs-news/news': [{ component: 'news', heading: 'Company news', id: 'news-live-collection' }],
  }
  // Canonical homepage document. This is deliberately seeded before the public
  // homepage is served: the homepage route has no legacy JSX or runtime fallback.
  const homeTitle = args.company.strapline?.trim() || 'Professional Services. Reliable People. Meaningful Impact.'
  const homeDescription = args.company.introduction?.trim() || `${args.company.name || 'People Pulse Global Ltd'} delivers dependable professional services and practical support for individuals, businesses and communities.`
  const sectors = Array.from(new Set((args.services || []).flatMap((service) => service.sectors || []).map((value) => String(value).trim()).filter(Boolean))).slice(0, 8)
  const homeSections: Array<Record<string, any>> = [
    {
      type: 'carousel', visible: true, sectionId: 'home-hero-slides', homeComponent: 'hero',
      eyebrow: bi('UNITED KINGDOM · PEOPLE PULSE GLOBAL LTD'),
      heading: bi('Professional Services. Reliable People. Meaningful Impact.'),
      lead: bi('People-first support for individuals, employers and communities.'),
      body: bi('Visa processing support, recruitment and employment placement, temporary staffing, commercial cleaning and business support.'),
      proofItems: [bi('People-first approach'), bi('Clear communication'), bi('Responsible coordination')],
      focusItems: [bi('People'), bi('Workplaces'), bi('Communities')],
      focusLabel: bi('Our focus'), focusNote: bi('One dependable partner for different needs.'),
      visualCaption: bi('CONNECTING PEOPLE. SUPPORTING BUSINESSES.'),
      floatingTopTitle: bi('People first'), floatingTopBody: bi('Talent and opportunity'),
      floatingBottomTitle: bi('Meaningful impact'), floatingBottomBody: bi('Community initiatives'),
      buttonConfig: { visible: true, mode: 'both', label: bi('Discuss your requirements'), href: '#contact', action: 'anchor', secondaryLabel: bi('Explore our services'), secondaryHref: '#services', secondaryAction: 'anchor' },
      items: [
        { title: bi('Clear guidance for your next step.'), body: bi('Practical support to organise the relevant information and application steps.'), tag: bi('VISA PROCESSING & SUPPORT'), image: { src: '/img/about-3.jpg', alt: bi('Passports and travel documents representing visa processing support') }, href: '/services/visa-processing' },
        { title: bi('Connecting people with opportunity.'), body: bi('Structured recruitment support for employers and candidates.'), tag: bi('PEOPLE & WORKFORCE'), image: { src: '/img/training-1.jpg', alt: bi('Professionals collaborating in a workplace') }, href: '/services/recruitment-employment' },
        { title: bi('Flexible support for changing needs.'), body: bi('Temporary staffing and operational services shaped around agreed requirements.'), tag: bi('BUSINESS SUPPORT'), image: { src: '/img/service-1.jpg', alt: bi('Professional operational workplace') }, href: '/services/temporary-staffing' },
      ],
    },
    {
      type: 'stats', visible: true, sectionId: 'home-company-facts', homeComponent: 'growth',
      eyebrow: bi('PEOPLE PULSE GLOBAL AT A GLANCE'), heading: bi('Our work, guided by people and purpose.'), items: [],
      contentCollection: collection('stat', 8, 4),
    },
    {
      type: 'richText', visible: true, sectionId: 'home-visa-feature', homeComponent: 'visaFeature',
      eyebrow: bi('EXISTING PPG SERVICE · VISA PROCESSING'), heading: bi('Make your next move with clear guidance.'),
      body: [bi('Explore UK visa categories and get support to organise the application steps relevant to your circumstances.'), bi('Immigration decisions are made by the relevant authorities. Requirements can change and outcomes are not guaranteed.')],
      image: { src: '/img/training-4.jpg', alt: bi('People reviewing travel and application documents') },
      stampLabel: bi('UK VISA SUPPORT'), visualCaption: bi('INFORMATION · DOCUMENTS · APPLICATION SUPPORT'),
      buttonConfig: { visible: true, mode: 'primary', label: bi('Explore visa support'), href: '/services/visa-processing', action: 'route' },
    },
    {
      type: 'cards', visible: true, sectionId: 'home-service-highlights', homeComponent: 'marquee',
      heading: bi('People Pulse Global service areas'), columns: 4,
      items: [bi('Recruitment & Employment'), bi('Temporary Staffing'), bi('Commercial Cleaning'), bi('Community & Business Support')].map((title) => ({ title })),
    },
    {
      type: 'richText', visible: true, sectionId: 'home-company-introduction', homeComponent: 'about',
      eyebrow: bi('WHO WE ARE'), heading: bi('Practical support. Positive outcomes.'),
      body: [bi(homeDescription)],
      image: { src: '/img/office-3.jpg', alt: bi('Professional city and workplace environment') }, reverse: true,
      stampTop: bi('PEOPLE PULSE'), stampBottom: bi('GLOBAL LTD'), stampNote: bi('PEOPLE · BUSINESS · COMMUNITY'),
      visualNote: bi('Professional services with a people-first approach'), missionLabel: bi('OUR MISSION'),
      actionLabel: bi('Get to know our approach'), actionHref: '/about',
    },
    {
      type: 'contentFeed', visible: true, sectionId: 'home-service-areas', homeComponent: 'services',
      eyebrow: bi('WHAT WE DO'), heading: bi('Services built around real-world needs.'),
      introBody: bi('Explore the service areas and see how we can support your next step.'), components: ['service'], items: [], columns: 3,
      contentCollection: collection('service', 12, 3),
    },
    {
      type: 'cards', visible: true, sectionId: 'home-sectors', homeComponent: 'sectors',
      eyebrow: bi('FLEXIBLE SERVICE REACH'), heading: bi('Support across different environments.'),
      introBody: bi('We adapt practical solutions to the environment, agreed scope and operating requirements.'), itemPrefix: bi('SECTOR'), columns: 3,
      items: sectors.map((title) => ({ title: bi(title) })),
    },
    {
      type: 'contentFeed', visible: true, sectionId: 'home-operations', homeComponent: 'operations',
      eyebrow: bi('HOW WE WORK'), heading: bi('Clear steps. Thoughtful delivery.'),
      introBody: bi('Every enquiry is different. We take time to understand the need, agree a practical scope and keep communication clear throughout the process.'),
      components: ['operation'], items: [], columns: 3, contentCollection: collection('operation', 12, 3),
    },
    {
      type: 'contentFeed', visible: true, sectionId: 'home-community-initiatives', homeComponent: 'community',
      eyebrow: bi('MEANINGFUL IMPACT'), heading: bi('Supporting the people and places that matter.'),
      introBody: bi('We aim to help bring people, communities, organisations and supporters together to contribute towards meaningful causes and help people in need.'),
      commitmentTitle: bi('Transparency & responsible fundraising'),
      commitmentBody: bi('We aim to maintain transparent fundraising arrangements, clear project information and appropriate records. Activities undertaken on behalf of registered charities or specific charitable projects are subject to relevant agreements, permissions and applicable requirements.'),
      components: ['project'], items: [], columns: 3, contentCollection: collection('project', 6, 3),
    },
    {
      type: 'carousel', visible: true, sectionId: 'home-news-rail', homeComponent: 'news',
      eyebrow: bi('PEOPLE PULSE GLOBAL UPDATES'), heading: bi('News and company updates.'),
      body: bi('Company news, service updates and announcements.'), components: ['news'], items: [],
      contentCollection: collection('news', 8, 3), maxItems: 8,
    },
    {
      type: 'carousel', visible: true, sectionId: 'home-case-studies-gallery', homeComponent: 'successStories',
      eyebrow: bi('WORK AND COMMUNITY STORIES'), heading: bi('Case studies and stories.'),
      body: bi('Approved examples of our work and community initiatives.'), components: ['success-story'], items: [],
      contentCollection: collection('success-story', 8, 3), maxItems: 8,
    },
    {
      type: 'cards', visible: true, sectionId: 'home-mission-vision-values', homeComponent: 'missionVisionValues',
      dataSource: 'portfolio-mvv', eyebrow: bi('OUR PURPOSE'), heading: bi('A clear purpose. A people-first approach.'),
      introBody: bi('Our mission, vision and values guide how we work with people, employers and communities.'),
      items: [], columns: 3,
    },
    {
      type: 'cards', visible: true, sectionId: 'home-working-principles', homeComponent: 'why',
      eyebrow: bi('WHY PEOPLE PULSE'), heading: bi('A partner you can work with confidently.'),
      introBody: bi('We value dependable service, straightforward communication and long-term relationships. Our approach is guided by the needs of the people and organisations we support.'),
      items: [], columns: 3, contentCollection: collection('reason', 8, 3),
    },
    {
      type: 'cta', visible: true, sectionId: 'home-contact-cta', homeComponent: 'workTogether',
      eyebrow: bi("LET'S WORK TOGETHER"), heading: bi('One conversation can start a meaningful partnership.'),
      body: bi('Start a conversation with People Pulse Global Ltd.'), audienceLine: bi('Employers · Job seekers · Property managers · Community organisations'),
      primary: { label: bi('Talk to our team'), href: '#contact' },
      buttonConfig: { visible: true, mode: 'primary', label: bi('Talk to our team'), href: '#contact', action: 'anchor' },
    },
    {
      type: 'contact', visible: true, sectionId: 'home-contact-form', homeComponent: 'contact',
      eyebrow: bi("LET'S WORK TOGETHER"), heading: bi('Tell us what you need.'),
      address: bi(args.company.location || ''), phones: [args.company.phone].filter(Boolean),
      emails: args.contactEmails.map((entry) => entry.email).filter(Boolean),
      servicePromise: bi('Professional and responsive communication'), formEyebrow: bi('GET IN TOUCH'),
      formDescription: bi('Share a little about what you are looking for. The right team will follow up.'),
    },
  ]
  // The new template's primary experience is ordered first. Existing PPG
  // sections (visa support, sectors, operations, community, news, stories, etc.)
  // remain enabled below it and remain editable through Page Builder.
  const templateLeadOrder = [
    'home-hero-slides', 'home-service-areas', 'home-working-principles',
    'home-mission-vision-values', 'home-company-facts', 'home-visa-feature',
    'home-service-highlights', 'home-company-introduction', 'home-sectors',
    'home-operations', 'home-community-initiatives', 'home-news-rail',
    'home-case-studies-gallery', 'home-contact-cta', 'home-contact-form',
  ]
  homeSections.sort((a, b) => {
    const ai = templateLeadOrder.indexOf(String(a.sectionId || ''))
    const bi = templateLeadOrder.indexOf(String(b.sectionId || ''))
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi)
  })
  const homePage = {
    slug: '/', title: bi(homeTitle), subtitle: bi(homeDescription), metaDescription: bi(`${homeTitle} ${homeDescription}`),
    heroImage: '/img/carousel-1.jpg', heroTone: 'light', layout: 'wide', showPageHero: false, status: 'published', sortOrder: 0, __ppgSeedManaged: true, __ppgSeedVersion: 18, sections: homeSections,
  }
  if (await saveHomepageDocument(args.database, args.sql, args.siteId, homePage)) imported++; else preserved++

  for (const route of catalog) {
    const slug = route.slug === '/' ? '/' : route.slug.replace(/\/+$/, '')
    // The homepage is saved above through its dedicated, edit-preserving writer.
    if (slug === '/') continue
    const catalogSections = staticSections(route, slug)
    const curatedSections = legacyRouteSections(slug, args)
    // Never replace real content imported from the previous PPG website with a
    // generic profile/placeholder. Curated PPG copy is only used where the old
    // route catalogue contained a “will be updated soon” scaffold.
    const sections: Array<Record<string, any>> = hasSubstantivePageSections(catalogSections)
      ? catalogSections
      : curatedSections.length ? curatedSections : catalogSections
    for (const feed of feedByRoute[slug] || []) sections.push(liveFeed(feed.component, feed.heading, feed.id, 16))
    if (slug === '/services/visa-processing' && args.visaCategories?.length) {
      sections.push({ type: 'cards', visible: true, sectionId: 'visa-processing-categories', eyebrow: bi('VISA CATEGORIES'), heading: bi('Explore the main application routes'), columns: 3,
        items: args.visaCategories.map((category) => ({ title: bi(category.type), body: bi(`${category.subtypes.length} information entries`), tag: bi('Visa information'), href: `/services/visa-processing/${args.slugifyVisaCategory(category.type)}`, image: category.subtypes.find((entry) => entry.image?.path)?.image?.path ? { src: category.subtypes.find((entry) => entry.image?.path)?.image?.path || '', alt: bi(category.type) } : undefined })) })
    }
    if (slug === '/contact') {
      const globalResult = await args.database.execute(args.sql`SELECT value FROM site_global_state WHERE id = 1 LIMIT 1`)
      const global = decodeDocument(globalResult.rows?.[0]?.value) || {}
      const contact = decodeDocument(global.contactInfo) || {}
      const portfolio = decodeDocument(global.portfolio) || {}
      const localized = (value: unknown, fallback: string) => {
        const parsed = decodeDocument(value)
        return typeof value === 'string' && value.trim() ? value.trim() : text(parsed?.en) || fallback
      }
      const contactEmails = Array.isArray(portfolio.contactEmails)
        ? portfolio.contactEmails.map((item: unknown) => text(decodeDocument(item)?.email)).filter(Boolean)
        : []
      const emails = Array.isArray(contact.emails) ? contact.emails.map(text).filter(Boolean) : []
      const phones = Array.isArray(contact.phones) ? contact.phones.map(text).filter(Boolean) : []
      sections.push({
        type: 'contact', visible: true, sectionId: 'contact-details', heading: bi('Reach the right team'),
        address: bi(localized(contact.address, args.company.location)),
        phones: phones.length ? phones : [args.company.phone].filter(Boolean),
        emails: emails.length ? emails : contactEmails.length ? contactEmails : args.contactEmails.map((entry) => entry.email),
      })
    }
    const title = slug === '/services/visa-processing' ? 'Visa Processing & Application Support' : route.title || titleFromSlug(slug)
    const page = { slug, title: bi(title), subtitle: bi(`People Pulse Global Ltd · ${title}`), ...(slug.startsWith('/pages/branches/') ? { pageView: 'location-directory' } : {}), status: 'published', sortOrder: 0, sections }
    if (await savePageIfReplaceable(args.database, args.sql, args.siteId, page)) imported++; else preserved++
  }

  // Collection landing pages provide an editable home for team profiles and
  // resources without embedding fixed card markup in a route component.
  const supplementalPages: Array<Record<string, any>> = [
    {
      slug: '/about/team', title: bi('Our people'), subtitle: bi('Meet the people behind People Pulse Global Ltd.'),
      status: 'published', sortOrder: 0,
      sections: [
        { type: 'richText', visible: true, sectionId: 'team-introduction', eyebrow: bi('PEOPLE PULSE GLOBAL'), heading: bi('People make the difference.'), body: [bi('Team profiles are published here when the individual details and permission to publish have been confirmed.')] },
        liveFeed('team', 'Meet our people', 'team-live-collection', 24),
      ],
    },
    {
      slug: '/resources', title: bi('Resources and documents'), subtitle: bi('Approved company documents and useful resources.'),
      status: 'published', sortOrder: 0,
      sections: [
        { type: 'richText', visible: true, sectionId: 'resources-introduction', eyebrow: bi('INFORMATION LIBRARY'), heading: bi('Resources from People Pulse Global.'), body: [bi('Documents and resources are published here after they have been checked and approved for public distribution.')] },
        { type: 'reports', visible: true, sectionId: 'resources-library', heading: bi('Published resources'), eyebrow: bi('APPROVED DOCUMENTS'), items: [], contentCollection: collection('report', 24, 2) },
      ],
    },
  ]
  for (const page of supplementalPages) {
    if (await savePageIfReplaceable(args.database, args.sql, args.siteId, page)) imported++; else preserved++
  }

  // Build CMS-owned detail documents from the actual MySQL service collection,
  // including records added or edited after the original starter catalogue.
  const serviceMap = new Map<string, ServiceSeed>((args.services || []).filter((service) => service?.id).map((service) => [service.id, service]))
  const serviceRowsResult = await args.database.execute(args.sql`SELECT slug, title_en, summary_en, body_en, image_src, attributes, sort_order
    FROM cms_content_items WHERE site_id = ${args.siteId} AND component = 'service' AND status = 'published' AND route_parent = '/services' ORDER BY sort_order, id`)
  for (const row of (serviceRowsResult.rows || []) as Array<Record<string, any>>) {
    const id = text(row.slug)
    if (!id) continue
    const attributes = decodeDocument(row.attributes) || {}
    const lines = (value: unknown) => typeof value === 'string' ? value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : Array.isArray(value) ? value.map(text).filter(Boolean) : []
    serviceMap.set(id, {
      id, number: String(attributes.number || Number(row.sort_order || 0) + 1),
      name: text(row.title_en) || id, tagline: text(row.summary_en), description: text(row.body_en), image: text(row.image_src),
      imageAlt: text(attributes.imageAlt), features: lines(attributes.features), audiences: lines(attributes.audiences), sectors: lines(attributes.sectors),
      commitment: text(attributes.commitment), goal: text(attributes.goal),
    })
  }
  for (const service of serviceMap.values()) {
    if (!service?.id || service.id === 'visa-processing') continue
    const page = createServicePage(service)
    if (await savePageIfReplaceable(args.database, args.sql, args.siteId, page)) imported++; else preserved++
  }

  // Visa route content is imported from the existing project visa catalogue into
  // independently editable documents; the authoritative category entries stay PPG-owned.
  for (const category of args.visaCategories || []) {
    if (!category?.type) continue
    const page = createVisaCategoryPage(category, args.slugifyVisaCategory)
    if (await savePageIfReplaceable(args.database, args.sql, args.siteId, page)) imported++; else preserved++
  }

  console.info(`[PPG page import] ${imported} page documents created/upgraded; ${preserved} existing authored documents preserved.`)
}
