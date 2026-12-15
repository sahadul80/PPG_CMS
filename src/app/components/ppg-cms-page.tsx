import type { CSSProperties } from 'react'
import { Fragment } from 'react'
import type { PageData, PageSection, Bilingual, CmsTypography, ServiceMotionSettings } from '@cms-kit/core/types/entityType'
import { getDefaultContentParent } from '@cms-kit/core/content/components'
import { getPublishedFeed } from '@cms-kit/site-content'
import PpgJobApplicationForm from './ppg-job-application-form'
import PpgCmsSectionView, { type ResolvedPageSection } from './ppg-cms-section-view'
import { getPpgChildServices, getPpgSiteContent } from '../lib/ppg-site-content'
import { getSiteGlobal } from '@cms-kit/page-builder/documents'
import PpgHomePage from './ppg-homepage'
import PpgTemplateServiceDetail from './template/ppg-template-service-detail'
import PpgTemplateServiceCatalogue, { type PpgTemplateCatalogueService } from './template/ppg-template-service-catalogue'
import { PpgTemplateSectionHeading } from './template/ppg-template-ui'
import { normalizeMediaSrc } from '@cms-kit/core/mediaUrl'
import { dedupePageSections } from '@cms-kit/core/content/component-policy'

type Copy = string | Bilingual | undefined | null
const text = (value: Copy, fallback = ''): string => typeof value === 'string' ? value : value?.en || fallback
const safeHref = (href?: string) => href && (/^(https?:\/\/|mailto:|tel:)/i.test(href) || (href.startsWith('/') && !href.startsWith('//')) || href.startsWith('#')) ? href : '#'

const FONT_STACKS: Record<NonNullable<CmsTypography['fontFamily']>, string> = {
  inherit: 'inherit', system: 'system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif',
  arial: 'Arial, Helvetica, sans-serif', georgia: 'Georgia, serif', times: '\"Times New Roman\", Times, serif',
  inter: 'Inter, system-ui, sans-serif', roboto: 'Roboto, Arial, sans-serif',
}

function typographyStyle(value?: CmsTypography): CSSProperties {
  if (!value) return {}
  const fonts: Record<NonNullable<CmsTypography['fontFamily']>, string> = {
    inherit: 'inherit', system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    arial: 'Arial, Helvetica, sans-serif', georgia: 'Georgia, serif', times: '"Times New Roman", Times, serif',
    inter: 'Inter, system-ui, sans-serif', roboto: 'Roboto, Arial, sans-serif',
  }
  const style = {} as CSSProperties & {
    '--ppg-page-typography-color-light'?: string
    '--ppg-page-typography-color-dark'?: string
  }
  if (value.fontFamily && fonts[value.fontFamily]) style.fontFamily = fonts[value.fontFamily]
  if (value.fontWeight) style.fontWeight = value.fontWeight
  if (Number.isFinite(value.fontSize)) style.fontSize = `${value.fontSize}px`
  const lightColor = value.color && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : undefined
  const darkColor = value.dark?.color && /^#[0-9a-f]{6}$/i.test(value.dark.color) ? value.dark.color : undefined
  if (lightColor || darkColor) style.color = 'var(--ppg-page-typography-color, inherit)'
  if (lightColor) style['--ppg-page-typography-color-light'] = lightColor
  if (darkColor) style['--ppg-page-typography-color-dark'] = darkColor
  if (Number.isFinite(value.letterSpacing)) style.letterSpacing = `${value.letterSpacing}em`
  if (Number.isFinite(value.lineHeight)) style.lineHeight = value.lineHeight
  return style
}

export default async function PpgCmsPage({ page, brandName: suppliedBrandName }: { page: PageData; brandName?: string }) {
  const global = suppliedBrandName ? null : await getSiteGlobal().catch(() => null)
  const globalDocument = global && typeof global === 'object' ? global as Record<string, any> : {}
  const portfolio = globalDocument.portfolio && typeof globalDocument.portfolio === 'object' ? globalDocument.portfolio as Record<string, any> : {}
  const brand = portfolio.brandIdentity && typeof portfolio.brandIdentity === 'object' ? portfolio.brandIdentity as Record<string, any> : {}
  const brandName = suppliedBrandName || (typeof brand.name?.en === 'string' ? brand.name.en : typeof globalDocument.siteIdentity?.name === 'string' ? globalDocument.siteIdentity.name : '')
  const title = text(page.title, brandName)
  const subtitle = text(page.subtitle)
  // Page Builder stores collection configuration, not a stale copy of the records.
  // Resolve published records from MySQL at render time so every collection section
  // (services, jobs, news, projects, team, notices, etc.) stays live and editable.
  const resolvedSections = await Promise.all((page.sections || []).map(async (section): Promise<ResolvedPageSection> => {
    if (section.visible === false) return section
    const collection = section.contentCollection
    const collectionEnabled = section.type === 'contentFeed' ? collection?.enabled !== false : collection?.enabled === true
    if (!collectionEnabled) return section
    const component = collection?.component || (section.type === 'contentFeed' ? section.components[0] : undefined)
    if (!component) return section
    const collectionParent = page.slug === '/' ? getDefaultContentParent(component) : page.slug
    const resolvedFeedItems = await getPublishedFeed([component], collection?.maxItems ?? 12, collectionParent, collection?.selectedRecordIds).catch(() => [])
    return { ...section, resolvedFeedItems }
  }))
  const sections = dedupePageSections(resolvedSections.filter((section) => section.visible !== false), page.slug)
  const isServiceDirectoryPage = page.slug === '/services'
  const isServiceRootPage = /^\/services\/[^/]+$/.test(page.slug)
  const siteData = page.slug === '/contact' || isServiceRootPage || isServiceDirectoryPage ? await getPpgSiteContent().catch(() => null) : null
  const serviceInterests = page.slug === '/contact' ? siteData?.services.map((service) => service.name) || [] : []
  const serviceId = isServiceRootPage ? page.slug.split('/').filter(Boolean).at(-1) || '' : ''
  const activeService = siteData?.services.find((service) => service.id === serviceId)
  // Always resolve the published child catalogue for a service landing page.
  // A legacy contentFeed section must not suppress the template's grouped
  // category cards and process UI when the feed itself resolves no records.
  const childServices = activeService ? await getPpgChildServices(page.slug).catch(() => []) : []
  const operationByService: Record<string, string> = {
    'recruitment-employment': 'candidate-coordination',
    'temporary-staffing': 'candidate-coordination',
    'commercial-cleaning': 'cleaning-delivery',
    'community-business-support': 'community-coordination',
    'visa-processing': 'visa-application-support',
  }
  const activeOperation = activeService ? siteData?.operations.find((operation) => operation.id === operationByService[activeService.id]) : undefined
  const isServiceDirectoryFeed = (section: ResolvedPageSection) => section.homeComponent === 'services' || (section.type === 'contentFeed' && (section.contentCollection?.component === 'service' || section.components?.includes('service')))
  const serviceDirectoryFeedIndex = isServiceDirectoryPage ? sections.findIndex(isServiceDirectoryFeed) : -1
  const serviceDirectorySection = serviceDirectoryFeedIndex >= 0 ? sections[serviceDirectoryFeedIndex] : undefined
  const serviceDirectoryFeedItems = (serviceDirectorySection?.resolvedFeedItems || []).filter((item) => item.component === 'service')
  const selectedServiceIds = serviceDirectorySection?.contentCollection?.selectedRecordIds
  const serviceRecords = siteData?.services || []
  const orderedServiceRecords = serviceDirectorySection
    ? Array.isArray(selectedServiceIds)
      ? selectedServiceIds.map((recordId) => serviceRecords.find((service) => service.recordId === recordId)).filter((service): service is NonNullable<typeof service> => Boolean(service))
      : serviceDirectoryFeedItems.length
        ? serviceDirectoryFeedItems.map((item) => serviceRecords.find((service) => service.id === item.slug)).filter((service): service is NonNullable<typeof service> => Boolean(service))
        : serviceRecords
    : serviceRecords
  const directoryServices: PpgTemplateCatalogueService[] = orderedServiceRecords.map((service) => ({
    id: service.id,
    name: service.name,
    tagline: service.tagline,
    description: service.description,
    sicCode: service.sicCode,
    design: service.sectionDesign,
    image: normalizeMediaSrc(service.image),
    imageAlt: service.imageAlt || service.name,
    note: service.id === 'visa-processing' ? 'General guidance only. Individual visa decisions need regulated immigration advice.' : undefined,
    features: service.features || [],
    audiences: service.audiences || [],
    processSteps: siteData?.operations.find((operation) => operation.id === operationByService[service.id])?.steps || [],
    offerings: (service.children || []).map((child) => ({
      id: child.id,
      name: child.name,
      tagline: child.tagline,
      category: child.serviceCategory,
      categoryDescription: child.categoryDescription,
      description: child.description,
      href: `/services/${service.id}/${child.id}`,
    })),
  }))
  const hasServiceDirectoryFeed = serviceDirectoryFeedIndex >= 0
  const renderServiceDirectory = (motionSettings?: ServiceMotionSettings) => <section className="ppg-template-services-page-section ppg-template-services" id="services-directory">
    <div className="ppg-container">
      <PpgTemplateSectionHeading eyebrow="OUR SERVICES" title="Professional support for people and businesses." description="Explore our service areas, understand what each includes and choose the right next step." />
    </div>
    <PpgTemplateServiceCatalogue services={directoryServices} motion={motionSettings} />
  </section>
  if (page.slug === '/') return <PpgHomePage page={{ ...page, sections: sections as PageSection[] }} />
  return <main className={`ppg-container ppg-cms-page ppg-template-inner-page ppg-cms-page-${page.layout || 'standard'} ppg-cms-page-padding-${page.contentPadding || 'normal'} ppg-cms-page-view-${page.pageView || 'default'} ppg-cms-cards-${page.cardStyle || 'default'} ppg-cms-hero-tone-${page.heroTone || 'light'}${isServiceDirectoryPage || isServiceRootPage ? ' ppg-cms-page-service-layout' : ''}`} style={typographyStyle(page.typography)} data-page-slug={page.slug}>
    {page.showPageHero !== false && <header className="ppg-cms-hero">
      {page.heroImage && <img className="ppg-cms-hero-image" src={normalizeMediaSrc(page.heroImage)} alt="" fetchPriority="high" />}
      <div className="ppg-cms-hero-content">
        {brandName && <p className="ppg-cms-eyebrow" style={typographyStyle(page.typography)}>{brandName}</p>}
        <h1 style={typographyStyle(page.typography)}>{title}</h1>
        {subtitle && <p style={typographyStyle(page.typography)}>{subtitle}</p>}
      </div>
    </header>}
    {isServiceDirectoryPage && !hasServiceDirectoryFeed ? renderServiceDirectory() : null}
    {sections.length === 0 && activeService ? <PpgTemplateServiceDetail service={activeService} childServices={childServices} operation={activeOperation} showOverview /> : null}
    {sections.map((section, index) => <Fragment key={section.sectionId || index}>
      {isServiceDirectoryPage && isServiceDirectoryFeed(section)
        ? index === serviceDirectoryFeedIndex ? renderServiceDirectory(section.serviceMotion) : null
        : activeService && isServiceDirectoryFeed(section)
          ? null
          : <PpgCmsSectionView section={section} pageTypography={page.typography} pageSlug={page.slug} contactInterests={serviceInterests} showContactMap={page.showContactMap === true} />}
      {index === 0 && activeService ? <PpgTemplateServiceDetail service={activeService} childServices={childServices} operation={activeOperation} /> : null}
    </Fragment>)}
    {sections.length === 0 && !activeService && <section className="ppg-template-page-empty"><div className="ppg-template-page-empty-panel"><span className="ppg-template-eyebrow">PAGE CONTENT</span><h2>This page is ready for CMS content.</h2><p>The page route is connected to Page Builder. Add and publish its sections in CMS → Website Pages to make them visible here.</p></div></section>}
    {page.contentComponent === 'job' && page.contentSlug && <>
      {page.jobDetails && <section className="ppg-cms-section ppg-cms-job-details"><h2>Role information</h2><div className="ppg-cms-job-meta">{page.jobDetails.location?.en && <span>{page.jobDetails.location.en}</span>}{page.jobDetails.employmentType && <span>{page.jobDetails.employmentType}</span>}{page.jobDetails.vacancies && <span>{page.jobDetails.vacancies} vacancies</span>}{page.jobDetails.salary && <span>{page.jobDetails.salary}</span>}{page.jobDetails.deadline && <span>Apply by {page.jobDetails.deadline}</span>}</div>{page.jobDetails.attachmentUrl && <a className="ppg-button ppg-button-secondary" href={safeHref(page.jobDetails.attachmentUrl)} target="_blank" rel="noreferrer">View job attachment</a>}</section>}
      <section className="ppg-cms-section ppg-cms-job-application" id="apply"><h2>Apply for this position</h2><PpgJobApplicationForm jobSlug={page.contentSlug} jobTitle={title} /></section>
    </>}
  </main>
}
