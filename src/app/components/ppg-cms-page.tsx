import { Fragment } from 'react'
import Link from 'next/link'
import { Briefcase, CalendarClock, ChevronRight, MapPin, Users, Wallet } from 'lucide-react'
import type { PageData, PageSection, ServiceMotionSettings } from '@cms-kit/core/types/entityType'
import { getDefaultContentParent } from '@cms-kit/core/content/components'
import { getPublishedFeed } from '@cms-kit/site-content'
import PpgJobApplicationForm from './ppg-job-application-form'
import PpgCmsSectionView, { sectionHasContent, type ResolvedPageSection } from './ppg-cms-section-view'
import PpgCmsPageNav from './ppg-cms-page-nav'
import { buildCrumbs, safeHref, sameCopy, slugify, text, typographyStyle } from '../lib/cms-page-utils'
import { getPpgChildServices, getPpgSiteContent } from '../lib/ppg-site-content'
import { getSiteGlobal } from '@cms-kit/page-builder/documents'
import PpgHomePage from './ppg-homepage'
import PpgTemplateServiceDetail from './template/ppg-template-service-detail'
import PpgTemplateServiceCatalogue, { type PpgTemplateCatalogueService } from './template/ppg-template-service-catalogue'
import { PpgTemplateSectionHeading } from './template/ppg-template-ui'
import { normalizeMediaSrc } from '@cms-kit/core/mediaUrl'
import { dedupePageSections } from '@cms-kit/core/content/component-policy'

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
  const isServiceDirectoryFeed = (section: ResolvedPageSection) => section.homeComponent === 'services' || (section.type === 'contentFeed' && (section.contentCollection?.component === 'service' || section.components?.includes('service')))
  const visibleSections = dedupePageSections(resolvedSections.filter((section) => section.visible !== false), page.slug) as ResolvedPageSection[]
  // Inner pages never show empty sections (the homepage manages its own); the service directory feed is kept because it renders the catalogue instead.
  const sections = page.slug === '/' ? visibleSections : visibleSections.filter((section) => isServiceDirectoryFeed(section) || sectionHasContent(section, page.slug))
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
  // Stable, unique anchors for every section plus the "On this page" navigation.
  const usedAnchors = new Set<string>()
  const anchors = sections.map((section, index) => {
    const base = slugify(text('heading' in section ? section.heading : undefined)) || slugify(section.sectionId || '') || `section-${index + 1}`
    let id = base, n = 2
    while (usedAnchors.has(id)) id = `${base}-${n++}`
    usedAnchors.add(id)
    return id
  })
  const navItems = isServiceDirectoryPage || isServiceRootPage ? [] : sections.flatMap((section, index) => {
    const label = text('heading' in section ? section.heading : undefined)
    return label && !sameCopy(label, title) && !['cta', 'donation'].includes(section.type) && section.homeComponent !== 'hero' ? [{ id: anchors[index], label }] : []
  })
  const crumbs = buildCrumbs(page.slug, title)
  const isJob = page.contentComponent === 'job' && Boolean(page.contentSlug)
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
        <nav className="ppg-cms-breadcrumbs" aria-label="Breadcrumb"><ol>
          {crumbs.map((crumb, index) => <li key={`${crumb.label}-${index}`}>
            {crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
            {index < crumbs.length - 1 && <ChevronRight size={13} aria-hidden="true" />}
          </li>)}
        </ol></nav>
        <h1 style={typographyStyle(page.typography)}>{title}</h1>
        {subtitle && <p className="ppg-cms-hero-subtitle" style={typographyStyle(page.typography)}>{subtitle}</p>}
        {isJob && <div className="ppg-cms-hero-actions"><a className="ppg-button ppg-button-primary" href="#apply">Apply now</a>{(page.jobDetails as Record<string, any> | undefined)?.deadline && <span>Apply by {(page.jobDetails as Record<string, any>).deadline}</span>}</div>}
      </div>
    </header>}
    {navItems.length >= 3 && <PpgCmsPageNav items={navItems} />}
    {isServiceDirectoryPage && !hasServiceDirectoryFeed ? renderServiceDirectory() : null}
    {sections.length === 0 && activeService ? <PpgTemplateServiceDetail service={activeService} childServices={childServices} operation={activeOperation} showOverview pageTitle={title} pageSubtitle={subtitle} /> : null}
    {sections.map((section, index) => <Fragment key={section.sectionId || index}>
      {isServiceDirectoryPage && isServiceDirectoryFeed(section)
        ? index === serviceDirectoryFeedIndex ? renderServiceDirectory(section.serviceMotion) : null
        : activeService && isServiceDirectoryFeed(section)
          ? null
          : <PpgCmsSectionView section={section} pageTypography={page.typography} pageSlug={page.slug} contactInterests={serviceInterests} showContactMap={page.showContactMap === true} pageTitle={title} pageSubtitle={subtitle} anchorId={anchors[index]} />}
      {index === 0 && activeService ? <PpgTemplateServiceDetail service={activeService} childServices={childServices} operation={activeOperation} /> : null}
    </Fragment>)}
    {sections.length === 0 && !activeService && !isJob && <section className="ppg-template-page-empty"><div className="ppg-template-page-empty-panel"><span className="ppg-template-eyebrow">COMING SOON</span><h2>We are still preparing this page.</h2><p>The full content will be available shortly. In the meantime, our team is happy to help directly.</p><div className="ppg-template-page-empty-actions"><Link className="ppg-button ppg-button-primary" href="/contact">Contact our team</Link><Link className="ppg-button ppg-button-secondary" href="/">Back to home</Link></div></div></section>}
    {isJob && <>
      {page.jobDetails && (() => {
        const d = page.jobDetails as Record<string, any>
        const facts = [
          { icon: MapPin, label: 'Location', value: d.location?.en },
          { icon: Briefcase, label: 'Employment type', value: d.employmentType },
          { icon: Users, label: 'Vacancies', value: d.vacancies ? String(d.vacancies) : '' },
          { icon: Wallet, label: 'Salary', value: d.salary },
          { icon: CalendarClock, label: 'Apply by', value: d.deadline },
        ].filter((fact) => fact.value)
        if (!facts.length && !d.attachmentUrl) return null
        return <section className="ppg-cms-section ppg-cms-job-details" aria-labelledby="job-role-title"><h2 id="job-role-title">Role at a glance</h2>
          {facts.length > 0 && <dl className="ppg-cms-job-meta">{facts.map(({ icon: Icon, label, value }) => <div key={label}><dt><Icon size={16} aria-hidden="true" />{label}</dt><dd>{value}</dd></div>)}</dl>}
          {d.attachmentUrl && <a className="ppg-button ppg-button-secondary" href={safeHref(d.attachmentUrl)} target="_blank" rel="noopener noreferrer">View job attachment</a>}
        </section>
      })()}
      <section className="ppg-cms-section ppg-cms-job-application" id="apply" aria-labelledby="job-apply-title"><h2 id="job-apply-title">Apply for this position</h2><PpgJobApplicationForm jobSlug={page.contentSlug!} jobTitle={title} /></section>
    </>}
  </main>
}
