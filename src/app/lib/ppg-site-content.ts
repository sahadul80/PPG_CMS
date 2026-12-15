import "server-only";
import type { CmsContent, CommunityProject, Operation } from './cms-types'
import type { SectionDesign } from '@cms-kit/core/types/entityType'
import { getPublishedFeed, getPublishedContentDetailPage, listItems } from '@cms-kit/site-content'
import { getSiteGlobal } from '@cms-kit/page-builder/documents'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function englishValue(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  const record = asRecord(value)
  return typeof record.en === 'string' ? record.en.trim() : ''
}

const lines = (value: unknown): string[] => typeof value === 'string' ? value.split(/\r?\n/).map((part) => part.trim()).filter(Boolean) : []

function mapServiceSectionDesign(values: Record<string, string>): SectionDesign | undefined {
  const number = (key: string, min: number, max: number) => {
    const value = values[key]
    if (value === undefined || value.trim() === '') return undefined
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : undefined
  }
  const enumValue = <T extends string>(key: string, allowed: readonly T[]) => allowed.includes(values[key] as T) ? values[key] as T : undefined
  const colour = (key: string) => /^#[0-9a-f]{6}$/i.test(values[key] || '') ? values[key] : undefined
  const design: SectionDesign = {
    width: enumValue('sectionWidth', ['narrow', 'standard', 'wide', 'full'] as const),
    maxWidth: number('sectionMaxWidth', 320, 2400), minHeight: number('sectionMinHeight', 0, 1600),
    textAlign: enumValue('sectionTextAlign', ['left', 'center', 'right'] as const),
    paddingTop: number('sectionPaddingTop', 0, 400), paddingBottom: number('sectionPaddingBottom', 0, 400),
    paddingInline: number('sectionPaddingInline', 0, 400), marginTop: number('sectionMarginTop', 0, 400),
    marginBottom: number('sectionMarginBottom', 0, 400), gap: number('sectionGap', 0, 200),
    backgroundColor: colour('sectionBackgroundColor'), backgroundColorDark: colour('sectionBackgroundColorDark'),
    textColor: colour('sectionTextColor'), textColorDark: colour('sectionTextColorDark'), borderColor: colour('sectionBorderColor'),
    borderWidth: number('sectionBorderWidth', 0, 12), borderRadius: number('sectionBorderRadius', 0, 64),
    shadow: enumValue('sectionShadow', ['none', 'soft', 'medium', 'strong'] as const),
    overflow: enumValue('sectionOverflow', ['visible', 'hidden', 'clip'] as const),
    hideOnMobile: values.sectionHideOnMobile === 'hide' ? true : values.sectionHideOnMobile === 'show' ? false : undefined,
    hideOnDesktop: values.sectionHideOnDesktop === 'hide' ? true : values.sectionHideOnDesktop === 'show' ? false : undefined,
    animation: enumValue('sectionAnimation', ['none', 'fade', 'fade-up', 'slide-left', 'slide-right', 'scale'] as const),
    animationDuration: number('sectionAnimationDuration', 100, 3000), animationDelay: number('sectionAnimationDelay', 0, 2000),
    mobileWidth: enumValue('sectionMobileWidth', ['full', 'contained'] as const),
    mobileMaxWidth: number('sectionMobileMaxWidth', 280, 960), mobileMinHeight: number('sectionMobileMinHeight', 0, 1000),
    mobileTextAlign: enumValue('sectionMobileTextAlign', ['left', 'center', 'right'] as const),
    mobilePaddingTop: number('sectionMobilePaddingTop', 0, 240), mobilePaddingBottom: number('sectionMobilePaddingBottom', 0, 240),
    mobilePaddingInline: number('sectionMobilePaddingInline', 0, 64), mobileMarginTop: number('sectionMobileMarginTop', 0, 240),
    mobileMarginBottom: number('sectionMobileMarginBottom', 0, 240), mobileGap: number('sectionMobileGap', 0, 120),
    mobileColumns: enumValue('sectionMobileColumns', ['1', '2'] as const) ? Number(values.sectionMobileColumns) as 1 | 2 : undefined,
  }
  return Object.values(design).some((value) => value !== undefined) ? design : undefined
}

function mapServiceRecord(record: Awaited<ReturnType<typeof listItems>>[number], index: number): CmsContent['services'][number] {
  const values = record.values
  const videoType = values.cleaningVideoType
  return {
    id: record.slug,
    recordId: record.id,
    number: values.number || String(index + 1).padStart(2, '0'),
    name: values.title_en || record.slug,
    sicCode: values.sicCode || '',
    tagline: values.tagline || '',
    serviceCategory: values.serviceCategory || '',
    categoryDescription: values.categoryDescription || '',
    description: values.body_en || values.summary_en || '',
    features: lines(values.features),
    audiences: lines(values.audiences),
    sectors: lines(values.sectors),
    employerNote: values.employerNote || '',
    candidateNote: values.candidateNote || '',
    commitment: values.commitment || '',
    goal: values.goal || '',
    image: values.image || undefined,
    imageAlt: values.imageAlt || values.title_en || record.slug,
    cleaningVideoType: videoType === 'upload' || videoType === 'youtube' ? videoType : 'none',
    cleaningVideoUrl: values.cleaningVideoUrl || '',
    sectionDesign: mapServiceSectionDesign(values),
  }
}

function mapOperationRecord(record: Awaited<ReturnType<typeof listItems>>[number]): Operation {
  return {
    id: record.slug,
    recordId: record.id,
    title: record.values.title_en || record.slug,
    summary: record.values.summary_en || record.values.body_en || '',
    steps: lines(record.values.steps),
  }
}

function mapReasonRecord(record: Awaited<ReturnType<typeof listItems>>[number]) {
  return {
    id: record.slug,
    recordId: record.id,
    title: record.values.title_en || record.slug,
    description: record.values.summary_en || record.values.body_en || '',
  }
}

function mapCommunityProjectRecord(record: Awaited<ReturnType<typeof listItems>>[number]): CommunityProject {
  return {
    id: record.slug,
    recordId: record.id,
    title: record.values.title_en || record.slug,
    description: record.values.summary_en || record.values.body_en || '',
    image: record.values.image || undefined,
  }
}

/** Public company profile and structured collections, stored in MySQL Site Content. */
export async function getPpgSiteContent(): Promise<CmsContent> {
  const global = asRecord(await getSiteGlobal().catch(() => null))
  const portfolio = asRecord(global.portfolio)
  const brand = asRecord(portfolio.brandIdentity)
  const identity = asRecord(global.siteIdentity)
  const custom = asRecord(portfolio.customProperties)
  const company = {
    name: englishValue(brand.name) || englishValue(identity.name),
    strapline: englishValue(brand.tagline),
    headline: englishValue(brand.descriptor),
    introduction: englishValue(portfolio.about) || englishValue(brand.summary),
    mission: englishValue(portfolio.mission),
    vision: englishValue(portfolio.vision),
    values: Array.isArray(portfolio.values) ? portfolio.values.map((entry: unknown, index: number) => {
      const value = asRecord(entry)
      return {
        id: String(value.id || `portfolio-value-${index}`),
        title: englishValue(value.title ?? value.name),
        description: englishValue(value.description ?? value.body),
      }
    }).filter((value) => value.title || value.description) : [],
    location: typeof custom.location === 'string' ? custom.location : '',
    phone: typeof custom.phone === 'string' ? custom.phone : '',
    website: englishValue(identity.canonicalUrl),
  }
  const [serviceItems, operationItems, projectItems, reasonItems, statisticItems] = await Promise.all([
    listItems('service'),
    listItems('operation'),
    listItems('project'),
    listItems('reason'),
    listItems('stat'),
  ])
  const publishedServiceRecords = serviceItems.filter((record) => record.status === 'published')
  const serviceRecords = publishedServiceRecords
    .filter((record) => (record.values.routeParent || '/services') === '/services')
    .sort((a, b) => {
      const aNumber = Number.parseInt(a.values.number || '', 10)
      const bNumber = Number.parseInt(b.values.number || '', 10)
      return (Number.isFinite(aNumber) ? aNumber : 999) - (Number.isFinite(bNumber) ? bNumber : 999) || a.id - b.id
    })
  const operations = operationItems
    .filter((record) => record.status === 'published' && (record.values.routeParent || '/about/service-approach') === '/about/service-approach')
    .sort((a, b) => Number(a.values.displayOrder || 0) - Number(b.values.displayOrder || 0) || a.id - b.id)
    .map(mapOperationRecord)
  const communityProjects = projectItems
    .filter((record) => record.status === 'published' && (record.values.routeParent || '/community') === '/community')
    .sort((a, b) => a.id - b.id)
    .map(mapCommunityProjectRecord)
  const reasons = reasonItems
    .filter((record) => record.status === 'published' && (record.values.routeParent || '/') === '/')
    .sort((a, b) => Number(a.values.displayOrder || 0) - Number(b.values.displayOrder || 0) || a.id - b.id)
    .map(mapReasonRecord)
  const services = serviceRecords.map((record, index) => ({
    ...mapServiceRecord(record, index),
    children: publishedServiceRecords
      .filter((child) => child.values.routeParent === `/services/${record.slug}`)
      .sort((a, b) => {
        const aNumber = Number.parseInt(a.values.number || '', 10)
        const bNumber = Number.parseInt(b.values.number || '', 10)
        return (Number.isFinite(aNumber) ? aNumber : 999) - (Number.isFinite(bNumber) ? bNumber : 999) || a.id - b.id
      })
      .map(mapServiceRecord),
  }))
  const statistics = statisticItems
    .filter((record) => record.status === 'published' && (record.values.routeParent || '/about/impact') === '/about/impact')
    .sort((a, b) => Number(a.values.displayOrder || 0) - Number(b.values.displayOrder || 0) || a.id - b.id)
    .map((record) => ({ id: record.slug, recordId: record.id, value: record.values.value || '', label: record.values.title_en || record.slug, icon: record.values.icon || 'users' }))
  return {
    schemaVersion: 7,
    company,
    services,
    operations,
    communityProjects,
    reasons,
    statistics,
    contactEmails: Array.isArray(portfolio.contactEmails) ? portfolio.contactEmails as CmsContent['contactEmails'] : [],
    footerNote: typeof portfolio.footerNote === 'string' ? portfolio.footerNote : '',
  }
}

/** Published services assigned beneath a specific service page (for example, child offerings under Recruitment). */
export async function getPpgChildServices(parentPath: string) {
  const items = await listItems('service')
  return items
    .filter((record) => record.status === 'published' && record.values.routeParent === parentPath)
    .sort((a, b) => {
      const aNumber = Number.parseInt(a.values.number || '', 10)
      const bNumber = Number.parseInt(b.values.number || '', 10)
      return (Number.isFinite(aNumber) ? aNumber : 999) - (Number.isFinite(bNumber) ? bNumber : 999) || a.id - b.id
    })
    .map(mapServiceRecord)
}

export async function getPpgJobs() {
  const items = await getPublishedFeed(['job'], 200, '/careers')
  return items.map((item) => ({
    id: String(item.id), title: item.title.en, slug: item.slug,
    department: item.category?.en || 'People Pulse Global',
    location: item.location?.en || 'Location to be confirmed',
    employmentType: item.employmentType || 'Employment type to be confirmed',
    workplace: '', summary: item.summary.en, description: item.summary.en,
    responsibilities: [], requirements: [], closingDate: item.deadline || '',
    status: 'published' as const, createdAt: item.date, updatedAt: item.date,
  }))
}

export async function getPpgJob(slug: string) {
  const jobs = await getPpgJobs()
  const job = jobs.find((entry) => entry.slug === slug)
  if (!job) return undefined
  const detail = await getPublishedContentDetailPage(`/careers/${slug}`)
  const body = detail.page?.sections?.flatMap((section) => section.type === 'richText' ? (section.body || []).map((part) => part.en) : []).filter(Boolean).join('\n\n')
  return { ...job, description: body || job.description }
}


/**
 * Homepage editorial rails are live Site Content collections.
 * Fetch records server-side from MySQL; never rely on bundled demo data.
 */
export async function getPpgHomepageCollections(newsLimit = 8, caseStudyLimit = 8) {
  const safeLimit = (value: number) => Number.isFinite(value) ? Math.max(1, Math.min(12, Math.trunc(value))) : 8
  const [news, caseStudies] = await Promise.all([
    getPublishedFeed(['news'], safeLimit(newsLimit), '/news'),
    getPublishedFeed(['success-story'], safeLimit(caseStudyLimit), '/community/case-studies'),
  ])

  return { news, caseStudies }
}
