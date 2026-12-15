import type { ExternalValue } from '@cms-kit/core/types/json'
import type { LandingComponentKey as LandingComponentKeyModel, PageSection, Section } from '@cms-kit/core/types/entityType'

/** Landing compositions are intentionally a strict subset of the page section model. */
export type LandingComponentKey = LandingComponentKeyModel

export const LANDING_COMPONENT_TYPE = {
  hero: 'carousel',
  growth: 'stats',
  visaFeature: 'richText',
  visaAction: 'cta',
  marquee: 'cards',
  about: 'richText',
  services: 'contentFeed',
  sectors: 'cards',
  operations: 'contentFeed',
  community: 'contentFeed',
  why: 'cards',
  workTogether: 'cta',
  contact: 'contact',
  missionVisionValues: 'cards',
  locations: 'richText',
  impactCards: 'cards',
  developmentAreas: 'cards',
  news: 'carousel',
  successStories: 'carousel',
  /** @deprecated Legacy CMS identity; normalized to `news` when reading the homepage. */
  stories: 'carousel',
  /** @deprecated Legacy identity used by an earlier homepage editor. */
  newsFeed: 'carousel',
  donate: 'cta',
} satisfies Record<LandingComponentKey, Section['type']>
export const LANDING_COMPONENT_KEYS = Object.keys(LANDING_COMPONENT_TYPE) as LandingComponentKey[]

/** Normalize legacy presentation aliases to one canonical homepage composition key. */
export function landingComponentIdentity(key: LandingComponentKey | undefined | null): string | undefined {
  if (!key) return undefined
  const aliases: Partial<Record<LandingComponentKey, string>> = {
    impactCards: 'services',
    developmentAreas: 'sectors',
    stories: 'news',
    newsFeed: 'news',
  }
  return aliases[key] || key
}

/**
 * Stable render identity for accidental duplicates. Collection feeds are the
 * same section when they request the same record collection/selection. Other
 * generic sections are compared only when they contain actual authored text,
 * so two untouched blank section drafts remain independently editable.
 */
function stableSectionValue(value: unknown, key = ''): unknown {
  if (key === 'sectionId' || key === 'visible') return undefined
  if (Array.isArray(value)) return value.map((item) => stableSectionValue(item)).filter((item) => item !== undefined)
  if (value && typeof value === 'object') {
    const output: Record<string, unknown> = {}
    for (const childKey of Object.keys(value as Record<string, unknown>).sort()) {
      const child = stableSectionValue((value as Record<string, unknown>)[childKey], childKey)
      if (child !== undefined) output[childKey] = child
    }
    return output
  }
  return value
}

function authoredTextValues(value: unknown): string[] {
  if (typeof value === 'string') return value.trim() ? [value.trim()] : []
  if (Array.isArray(value)) return value.flatMap(authoredTextValues)
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !['sectionId', 'visible', 'sectionOrder', 'sortOrder'].includes(key))
      .flatMap(([, child]) => authoredTextValues(child))
  }
  return []
}

export function pageSectionRenderIdentity(section: PageSection, pageSlug?: string): string | undefined {
  const landing = landingComponentIdentity(section.homeComponent)
  const isServiceFeed = section.type === 'contentFeed'
    && (section.contentCollection?.component === 'service' || section.components?.includes('service') === true)
  // The homepage and /services directory each have one catalogue slot.
  // Multiple feeds with different selections would still collide in one renderer.
  if ((pageSlug === '/' || pageSlug === '/services') && (landing === 'services' || isServiceFeed)) {
    return pageSlug === '/' ? 'home-service-catalogue' : 'service-directory'
  }
  if (landing === 'services') {
    const selected = section.contentCollection?.selectedRecordIds
    const selection = Array.isArray(selected) ? [...selected].sort((a, b) => a - b).join(',') : 'all-published'
    return `feed:service:${selection}`
  }
  if (landing) return `landing:${landing}`
  if (section.type === 'contentFeed') {
    const component = section.contentCollection?.component
      || (Array.isArray(section.components) ? [...section.components].sort().join(',') : '')
    if (component) {
      const selected = section.contentCollection?.selectedRecordIds
      const selection = Array.isArray(selected) ? [...selected].sort((a, b) => a - b).join(',') : 'all-published'
      return `feed:${component}:${selection}`
    }
  }
  const textValues = authoredTextValues(section)
  if (textValues.filter((value) => value.length >= 4).length < 2) return undefined
  return `authored:${JSON.stringify(stableSectionValue(section))}`
}

/**
 * Remove duplicate section IDs and repeated render identities on the public
 * site. The CMS retains authored rows so administrators can resolve them
 * without losing content. First visible occurrence wins.
 */
export function dedupePageSections<T extends PageSection>(sections: T[], pageSlug?: string): T[] {
  const seenIds = new Set<string>()
  const seenRenderIdentities = new Set<string>()
  const result: T[] = []
  for (const section of sections) {
    const id = typeof section.sectionId === 'string' ? section.sectionId.trim() : ''
    if (id && seenIds.has(id)) continue
    const identity = pageSectionRenderIdentity(section, pageSlug)
    if (identity && seenRenderIdentities.has(identity)) continue
    if (id) seenIds.add(id)
    if (identity) seenRenderIdentities.add(identity)
    result.push(section)
  }
  return result
}

export const LANDING_COMPONENT_OPTIONS = [
  { key: 'hero', label: 'Hero / service feature', labelBn: 'Hero / service feature', type: 'carousel' },
  { key: 'growth', label: 'Company metrics / impact statistics', labelBn: 'Company metrics / impact statistics', type: 'stats' },
  { key: 'visaFeature', label: 'Visa service feature', labelBn: 'Visa service feature', type: 'richText' },
  { key: 'visaAction', label: 'Visa service action', labelBn: 'Visa service action', type: 'cta' },
  { key: 'marquee', label: 'Service highlights strip', labelBn: 'Service highlights strip', type: 'cards' },
  { key: 'about', label: 'Company introduction', labelBn: 'Company introduction', type: 'richText' },
  { key: 'services', label: 'Service cards', labelBn: 'Service cards', type: 'contentFeed' },
  { key: 'sectors', label: 'Industry / service sectors', labelBn: 'Industry / service sectors', type: 'cards' },
  { key: 'operations', label: 'How we work / service process', labelBn: 'How we work / service process', type: 'contentFeed' },
  { key: 'community', label: 'Community initiatives', labelBn: 'Community initiatives', type: 'contentFeed' },
  { key: 'why', label: 'Why People Pulse Global', labelBn: 'Why People Pulse Global', type: 'cards' },
  { key: 'workTogether', label: 'Partnership call to action', labelBn: 'Partnership call to action', type: 'cta' },
  { key: 'contact', label: 'Homepage contact form', labelBn: 'Homepage contact form', type: 'contact' },
  { key: 'missionVisionValues', label: 'Mission, vision & values', labelBn: 'Mission, vision & values', type: 'cards' },
  { key: 'locations', label: 'Office locations / service areas', labelBn: 'Office locations / service areas', type: 'richText' },
  { key: 'impactCards', label: 'Services / what we do', labelBn: 'Services / what we do', type: 'cards' },
  { key: 'developmentAreas', label: 'Service areas', labelBn: 'Service areas', type: 'cards' },
  { key: 'news', label: 'News rail', labelBn: 'News rail', type: 'carousel' },
  { key: 'successStories', label: 'Case studies gallery', labelBn: 'Case studies gallery', type: 'carousel' },
] as const

export function isLandingComponentKey(value: ExternalValue): value is LandingComponentKey {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LANDING_COMPONENT_TYPE, value)
}

/**
 * Any page, including the homepage, may use normal Page Builder sections.
 * A section opts into a specialised landing composition only by setting a
 * registered homeComponent whose discriminator matches its section type.
 */
export function validatePageComponentLayers(slug: string, sections: ExternalValue): string | null {
  if (!Array.isArray(sections)) return 'Page sections must be an array.'
  const seenSectionIds = new Set<string>()
  const seenRenderIdentities = new Map<string, number>()
  for (const [index, value] of sections.entries()) {
    if (!value || typeof value !== 'object' || typeof (value as { type?: ExternalValue }).type !== 'string') {
      return `Section ${index + 1} has an invalid content type.`
    }
    const section = value as PageSection
    const sectionId = typeof section.sectionId === 'string' ? section.sectionId.trim() : ''
    if (sectionId) {
      if (seenSectionIds.has(sectionId)) return `Sections ${index + 1} and another section share the same section ID. Reopen Page Builder to repair the IDs, then save again.`
      seenSectionIds.add(sectionId)
    }
    const key = section.homeComponent
    // Keep the Section discriminator constrained to the normal page renderer's registry.
    const validTypes: Section['type'][] = ['richText', 'stats', 'cards', 'gallery', 'timeline', 'diagram', 'table', 'video', 'cta', 'noticeList', 'contact', 'donation', 'carousel', 'contentFeed', 'reports']
    if (!validTypes.includes(section.type)) return `Section ${index + 1} uses an unsupported page component.`
    if (key !== undefined && key !== null) {
      if (!isLandingComponentKey(key)) return `Section ${index + 1} uses an unknown landing component.`
      if (LANDING_COMPONENT_TYPE[key] !== section.type) return `Landing component “${key}” requires the “${LANDING_COMPONENT_TYPE[key]}” section type.`
    }
    const renderIdentity = section.visible === false ? undefined : pageSectionRenderIdentity(section, slug)
    if (renderIdentity) {
      const previousIndex = seenRenderIdentities.get(renderIdentity)
      if (previousIndex !== undefined) {
        const kind = renderIdentity === 'service-directory'
          ? 'the /services catalogue slot (only one service catalogue can be published on this page)'
          : renderIdentity.startsWith('landing:')
            ? `the “${renderIdentity.slice('landing:'.length)}” branded composition`
            : renderIdentity.startsWith('feed:')
              ? 'the same published content feed and record selection'
              : 'identical authored section content'
        return `Sections ${previousIndex + 1} and ${index + 1} both render ${kind}. Keep one section or edit the second section’s content/source before saving.`
      }
      seenRenderIdentities.set(renderIdentity, index)
    }
  }
  return null
}
