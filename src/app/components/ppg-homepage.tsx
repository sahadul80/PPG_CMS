import { Fragment, cloneElement, isValidElement } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import {
  ArrowRight, ArrowUpRight, Check, Users, BriefcaseBusiness, Building2,
  HandHeart, ShieldCheck, Clock3, Sparkles, Handshake,
  Droplets, Snowflake, Gift, HeartHandshake, Mail, Phone, MapPin, Boxes,
  Store, Truck, School, Globe2, Search,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CmsTypography, PageData, PageSection } from '@cms-kit/core/types/entityType'
import type { FeedItem } from '@cms-kit/core/content/components'
import type { Branch } from '@cms-kit/core/types/branch'
import type { ExternalValue } from '@cms-kit/core/types/json'
import { readCmsSettingValue } from '@cms-kit/core/server/settings-store'
import { normalizeWebsiteEssentials } from '@cms-kit/settings/websiteEssentials'
import PpgContactForm from './ppg-contact-form'
import PpgReveal from './ppg-reveal'
import PpgStepsCarousel from './ppg-steps-carousel'
import PpgCmsSectionView from './ppg-cms-section-view'
import { sectionDesignStyle } from '../lib/ppg-section-design'
import { getPpgHomepageCollections, getPpgSiteContent } from '../lib/ppg-site-content'
import { getSiteGlobal } from '@cms-kit/page-builder/documents'
import { dedupePageSections } from '@cms-kit/core/content/component-policy'
import type { CmsContent } from '../lib/cms-types'
import { mediaSource } from '@cms-kit/core/mediaUrl'
import { PpgTemplateAction, PpgTemplateEyebrow, PpgTemplateSectionHeading } from './template/ppg-template-ui'
import PpgTemplateServiceCatalogue, { type PpgTemplateCatalogueService } from './template/ppg-template-service-catalogue'
import { PpgTemplateFeatureGrid, PpgTemplateMissionSection } from './template/ppg-template-section-components'

type AnySection = PageSection & Record<string, any>
type HomePageData = PageData

function pageTypographyStyle(value?: CmsTypography): CSSProperties {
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
  if (value.fontFamily) style.fontFamily = fonts[value.fontFamily]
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

const serviceVisuals: Record<string, { image: string; alt: string; eyebrow: string }> = {
  'visa-processing': { image: '/img/about-3.jpg', alt: 'Passports and travel documents', eyebrow: 'VISA & APPLICATION SUPPORT' },
  'recruitment-employment': { image: '/img/training-1.jpg', alt: 'Professionals discussing work and planning', eyebrow: 'TALENT & PLACEMENT' },
  'temporary-staffing': { image: '/img/service-1.jpg', alt: 'Active retail and operational environment', eyebrow: 'FLEXIBLE WORKFORCE' },
  'commercial-cleaning': { image: '/img/office-4.jpg', alt: 'Modern commercial premises and facilities', eyebrow: 'WORKPLACE CARE' },
  'community-business-support': { image: '/img/worldmap.jpg', alt: 'Global map showing international connections', eyebrow: 'COMMUNITY IMPACT' },
}
const communityIcons: LucideIcon[] = [Droplets, Sparkles, Snowflake, Gift, HeartHandshake, Users]
const projectImages = ['/img/worldmap.jpg', '/img/office-4.jpg', '/img/training-3.jpg', '/img/service-4.jpg', '/img/training-2.jpg', '/img/training-1.jpg']
const sectorIcons: LucideIcon[] = [Boxes, Truck, Building2, Store, School, HandHeart]

function record(value: unknown): Record<string, any> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, any>
  if (typeof value === 'string') {
    try { const parsed = JSON.parse(value); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {} } catch { return {} }
  }
  return {}
}
function bi(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.trim() || fallback
  const candidate = record(value).en
  return typeof candidate === 'string' ? candidate.trim() || fallback : fallback
}
function lines(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => bi(item)).filter(Boolean)
  if (typeof value === 'string') return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)
  return []
}
function sectionBody(section: AnySection): string[] {
  const value = section.body
  if (Array.isArray(value)) return value.map((item) => bi(item)).filter(Boolean)
  const single = bi(value)
  return single ? single.split(/\r?\n\s*\r?\n/).map((item) => item.trim()).filter(Boolean) : []
}
function imageSource(value: unknown): string {
  return mediaSource(value)
}
function imageAlt(value: unknown, fallback = ''): string {
  return bi(record(value).alt, fallback)
}
function field(section: AnySection, key: string): any {
  return (section as Record<string, any>)[key]
}
type ButtonVariant = 'primary' | 'accent' | 'ghost' | 'outline' | 'outline-light'
function buttonVariantClass(variant: unknown, fallback: string) {
  const classes: Record<ButtonVariant, string> = {
    primary: 'ppg-button-primary', accent: 'ppg-button-accent', ghost: 'ppg-button-ghost',
    outline: 'ppg-button-outline', 'outline-light': 'ppg-button-outline-light',
  }
  return typeof variant === 'string' && variant in classes ? classes[variant as ButtonVariant] : fallback
}
function buttonTarget(action: unknown, destination: string): '_blank' | undefined {
  return action === 'external' || /^https?:\/\//i.test(destination) ? '_blank' : undefined
}
function buttonRel(target: '_blank' | undefined) { return target ? 'noreferrer' : undefined }
function button(section: AnySection, fallbackLabel: string, fallbackHref: string) {
  const config = record(section.buttonConfig)
  const primary = record(section.primary)
  const secondary = record(section.secondary)
  const mode = typeof config.mode === 'string' ? config.mode : 'primary'
  const useSecondary = mode === 'secondary'
  const destination = bi(useSecondary ? config.secondaryHref : config.href, bi(useSecondary ? secondary.href : primary.href, fallbackHref))
  return {
    label: bi(useSecondary ? config.secondaryLabel : config.label, bi(useSecondary ? secondary.label : primary.label, fallbackLabel)),
    href: destination,
    visible: config.visible !== false && (mode === 'primary' || mode === 'secondary' || mode === 'both'),
    mode,
    className: useSecondary ? buttonVariantClass(config.secondaryVariant, 'ppg-button-secondary') : buttonVariantClass(config.primaryVariant, 'ppg-button-primary'),
    target: buttonTarget(useSecondary ? config.secondaryAction : config.action, destination),
  }
}
function secondaryButton(section: AnySection, fallbackLabel: string, fallbackHref: string) {
  const config = record(section.buttonConfig)
  const secondary = record(section.secondary)
  const destination = bi(config.secondaryHref, bi(secondary.href, fallbackHref))
  return {
    label: bi(config.secondaryLabel, bi(secondary.label, fallbackLabel)),
    href: destination,
    visible: config.visible !== false && config.mode === 'both',
    className: buttonVariantClass(config.secondaryVariant, 'ppg-button-secondary'),
    target: buttonTarget(config.secondaryAction, destination),
  }
}
function sectionCollectionLimit(section: AnySection, fallback: number): number {
  const configured = Number((['news', 'stories', 'newsFeed', 'successStories'].includes(String(section.homeComponent)) ? section.maxItems : undefined) ?? record(section.contentCollection).maxItems ?? section.maxItems)
  return Number.isFinite(configured) && configured > 0 ? Math.min(configured, 100) : fallback
}
function collectionEnabled(section: AnySection): boolean {
  return section.contentCollection?.enabled !== false
}
function publishedCollectionSection(section: AnySection): AnySection {
  return { ...section, contentCollection: { ...record(section.contentCollection), enabled: true } } as AnySection
}
function shortCopy(value: string, max = 190): string {
  const clean = value.trim()
  if (clean.length <= max) return clean
  const boundary = clean.lastIndexOf(' ', max - 1)
  return `${clean.slice(0, boundary > max * .7 ? boundary : max).replace(/[,:;\s]+$/, '')}…`
}
function iconForStatistic(icon: string): LucideIcon {
  const icons: Record<string, LucideIcon> = {
    users: Users, briefcase: BriefcaseBusiness, home: Building2, building: Building2, heart: HandHeart,
    leaf: Sparkles, coins: Gift, shield: ShieldCheck, mail: Mail, 'map-pin': MapPin, location: MapPin,
  }
  return icons[icon] ?? Users
}
function href(value: unknown, fallback: string) {
  const candidate = bi(value, fallback)
  return /^(https?:\/\/|mailto:|tel:)/i.test(candidate) || (candidate.startsWith('/') && !candidate.startsWith('//')) || candidate.startsWith('#') ? candidate : fallback
}
function usePageItems<T extends { id: string }>(section: AnySection, values: T[], fallback: number): T[] {
  if (!collectionEnabled(section)) return []
  const selected = record(section.contentCollection).selectedRecordIds
  // An omitted selection means use the default set; an explicit [] means show none.
  const hasExplicitSelection = Array.isArray(selected)
  const selectedSet = hasExplicitSelection ? new Set(selected.map(String)) : null
  const filtered = selectedSet ? values.filter((item: any) => selectedSet.has(String(item.recordId)) || selectedSet.has(String(item.id)) || selectedSet.has(String(item.slug))) : values
  return filtered.slice(0, sectionCollectionLimit(section, fallback))
}

/**
 * Older Page Builder documents were created before the template component key
 * existed. Infer the presentation from the CMS section identity/type without
 * changing or replacing any authored content.
 */
function inferHomeComponent(section: AnySection, index: number): string | undefined {
  const aliases: Record<string, string> = {
    impactCards: 'services', developmentAreas: 'sectors', stories: 'news', newsFeed: 'news',
  }
  const explicit = String(section.homeComponent || '').trim()
  if (explicit) return aliases[explicit] || explicit

  const id = String(section.sectionId || '').toLowerCase()
  const heading = bi(section.heading).toLowerCase()
  const eyebrow = bi(section.eyebrow).toLowerCase()
  const copy = `${id} ${heading} ${eyebrow}`
  const collection = record(section.contentCollection)
  const component = String(collection.component || section.components?.[0] || '').toLowerCase()

  if (section.type === 'contact') return 'contact'
  if (section.type === 'stats') return 'growth'
  if (component === 'service' || /service[-_ ]?(areas|directory|highlights)|our services/.test(copy)) {
    return /highlight|marquee/.test(copy) ? 'marquee' : 'services'
  }
  if (component === 'operation' || /how we work|operations|delivery process/.test(copy)) return 'operations'
  if (component === 'project' || /community|fundraising|meaningful impact/.test(copy)) return 'community'
  if (component === 'news' || /news|updates|articles/.test(copy)) return 'news'
  if (component === 'success-story' || /case stud|success stor|testimonials/.test(copy)) return 'successStories'
  if (component === 'stat' || /at a glance|company facts|statistics|our impact/.test(copy)) return 'growth'
  if (component === 'reason' || /why people pulse|why choose|working principles|our values/.test(copy)) return 'why'
  if (/mission[\s&/-]*vision[\s&/-]*values|our purpose/.test(copy)) return 'missionVisionValues'
  if (/visa|immigration/.test(copy)) return section.type === 'cta' ? 'visaAction' : 'visaFeature'
  if (/sector|industry|industries/.test(copy)) return 'sectors'
  if (/location|branch|office/.test(copy)) return 'locations'
  if (/work together|talk to our team|start a conversation|contact cta/.test(copy)) return 'workTogether'
  if (/about|who we are|company introduction/.test(copy)) return 'about'
  if (section.type === 'carousel' && (index === 0 || /hero|banner|slider/.test(copy))) return 'hero'
  if (section.type === 'cta') return 'workTogether'
  return undefined
}

function renderHero(section: AnySection, content: CmsContent) {
  const slides = Array.isArray(section.items) ? section.items.map(record) : []
  const primary = button(section, 'Request a quote', '#contact')
  const extraAction = secondaryButton(section, 'Explore our services', '#services')
  const proof = lines(field(section, 'proofItems'))
  const focus = lines(field(section, 'focusItems'))
  const heading = bi(section.heading, 'Connecting people. Supporting businesses.')
  const highlightIndex = heading.toLowerCase().indexOf('supporting businesses')
  const firstPart = highlightIndex > 0 ? heading.slice(0, highlightIndex).trim() : heading
  const highlightedPart = highlightIndex > 0 ? heading.slice(highlightIndex).trim() : ''
  const orbitServices = (content.services || []).slice(0, 4)
  const orbitPositions = [
    { x: 50, y: 8, icon: Search },
    { x: 91, y: 50, icon: BriefcaseBusiness },
    { x: 50, y: 91, icon: Droplets },
    { x: 9, y: 50, icon: Globe2 },
  ]
  return <section className="ppg-template-hero bg-dots-soft" id="top" key={section.sectionId || 'home-hero'}>
    <div className="ppg-container ppg-template-hero-grid">
      <PpgReveal direction="left" className="ppg-template-hero-copy">
        <PpgTemplateEyebrow>{bi(section.eyebrow, 'UK-BASED · RECRUITMENT · STAFFING · CLEANING · VISA SUPPORT')}</PpgTemplateEyebrow>
        <h1>{firstPart}{highlightedPart ? <> <span>{highlightedPart}</span></> : null}</h1>
        <p className="ppg-template-hero-lede">{bi(field(section, 'lead'), 'Four services, one reliable team.')}</p>
        <p className="ppg-template-hero-description">{sectionBody(section).join(' ') || 'Professional support for individuals, employers and communities.'}</p>
        {(primary.visible || extraAction.visible) && <div className="ppg-template-hero-actions">
          {primary.visible && <PpgTemplateAction href={href(primary.href, '#contact')} target={primary.target} variant="primary">{primary.label}</PpgTemplateAction>}
          {extraAction.visible && <PpgTemplateAction href={href(extraAction.href, '#services')} target={extraAction.target} variant="secondary">{extraAction.label}</PpgTemplateAction>}
        </div>}
        {proof.length > 0 && <div className="ppg-template-hero-proof">{proof.map((item, index) => <span key={`${item}-${index}`}><Check size={15} aria-hidden="true" />{item}</span>)}</div>}
      </PpgReveal>
      <PpgReveal direction="right" delay={0.12} className="ppg-template-hero-art" ariaLabel="People Pulse Global services connected by one team">
        <div className="ppg-template-orbit-glow" />
        <svg className="ppg-template-orbit-lines" viewBox="0 0 480 440" role="img" aria-hidden="true">
          <defs><linearGradient id="ppgOrbitLine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9aa6b2" /><stop offset="1" stopColor="#586674" /></linearGradient></defs>
          <circle className="ppg-template-orbit-pulse" cx="240" cy="220" r="147" fill="none" stroke="url(#ppgOrbitLine)" strokeWidth="1.5" strokeDasharray="4 9" opacity=".55" />
          <circle className="ppg-template-orbit-pulse ppg-template-orbit-pulse-slow" cx="240" cy="220" r="94" fill="none" stroke="#586674" strokeWidth="1.5" opacity=".24" />
          <path d="M240 220V38M240 220L422 220M240 220V402M240 220L58 220" stroke="#586674" strokeWidth="1.5" strokeDasharray="5 7" opacity=".42" />
          <g className="ppg-template-orbit-particles" fill="#9aa6b2" stroke="#3f4b57" strokeWidth="1.4">
            <circle r="6"><animateMotion dur="3.2s" repeatCount="indefinite" path="M240 220L240 38" /></circle>
            <circle r="6"><animateMotion dur="3.2s" begin="-.8s" repeatCount="indefinite" path="M240 220L422 220" /></circle>
            <circle r="6"><animateMotion dur="3.2s" begin="-1.6s" repeatCount="indefinite" path="M240 220L240 402" /></circle>
            <circle r="6"><animateMotion dur="3.2s" begin="-2.4s" repeatCount="indefinite" path="M240 220L58 220" /></circle>
          </g>
          <circle cx="240" cy="220" r="7" fill="#e8674a" />
        </svg>
        <div className="ppg-template-orbit-core"><span>PEOPLE</span><strong>PULSE</strong><small>GLOBAL LTD</small></div>
        {orbitPositions.map((position, index) => {
          const Icon = position.icon
          const service = orbitServices[index]
          const label = service?.name || ['Recruitment', 'Staffing', 'Cleaning', 'Visa support'][index]
          return <a className={`ppg-template-orbit-node ppg-template-orbit-node-${index + 1} ppg-template-orbit-node-float`} key={service?.id || label} href={service ? `/services/${service.id}` : '#services'} aria-label={`Explore ${label}`}>
            <span><Icon size={24} strokeWidth={1.7} aria-hidden="true" /></span><small>{label}</small>
          </a>
        })}
        {slides[0]?.image?.src && <div className="ppg-template-orbit-photo"><img src={imageSource(slides[0].image.src)} alt={imageAlt(slides[0].image, bi(slides[0].title))} /></div>}
        {slides.length > 1 && <div className="ppg-template-hero-slide-list" aria-label="More People Pulse service highlights">{slides.slice(1).map((slide, index) => {
          const slideHref = href(slide.href, '#services')
          const image = imageSource(slide.image)
          return <a className="ppg-template-hero-slide" href={slideHref} key={`${bi(slide.title, 'slide')}-${index}`}>
            {image ? <img src={image} alt={imageAlt(slide.image, bi(slide.title))} loading="lazy" /> : null}
            <span><small>{bi(slide.tag, `SERVICE 0${index + 2}`)}</small><strong>{bi(slide.title)}</strong></span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        })}</div>}
        <div className="ppg-template-orbit-caption">{bi(field(section, 'visualCaption'), 'CONNECTING PEOPLE. SUPPORTING BUSINESSES.')}</div>
      </PpgReveal>
    </div>
    {focus.length > 0 && <div className="ppg-template-hero-focus"><div className="ppg-container"><span>{bi(field(section, 'focusLabel'), 'Our focus')}</span>{focus.map((item, index) => <Fragment key={`${item}-${index}`}><strong>{item}</strong>{index < focus.length - 1 ? <i aria-hidden="true" /> : null}</Fragment>)}<small>{bi(field(section, 'focusNote'), 'One dependable partner for different needs.')}</small></div></div>}
  </section>
}

function renderStats(section: AnySection, content: CmsContent) {
  const manualStats = Array.isArray(section.items) ? section.items.map((item: unknown, index: number) => ({ ...record(item), id: String(record(item).id || `manual-stat-${index}`) })) : []
  const useManual = section.dataSource === 'manual' || (manualStats.length > 0 && section.contentCollection?.enabled !== true)
  const stats = useManual ? manualStats : usePageItems(publishedCollectionSection(section), content.statistics, 8)
  const action = button(section, 'About us', '/about')
  const extraAction = secondaryButton(section, 'Contact us', '/contact')
  return <section className="ppg-facts-band" aria-label={bi(section.heading, 'People Pulse Global at a glance')} key={section.sectionId || 'home-facts'}>
    <div className="ppg-container">
      {(bi(section.eyebrow) || bi(section.heading) || bi(field(section, 'introBody'))) && <div className="ppg-facts-intro"><div>{bi(section.eyebrow) && <p className="ppg-kicker">{bi(section.eyebrow)}</p>}{bi(section.heading) && <h2>{bi(section.heading)}</h2>}</div>{bi(field(section, 'introBody')) && <p>{bi(field(section, 'introBody'))}</p>}</div>}
      {stats.length ? <div className="ppg-facts-grid">{stats.map((statistic: any) => {
        const StatisticIcon = iconForStatistic(statistic.icon || 'users')
        return <article className={`ppg-fact-card${statistic.id === 'uk-based' ? ' ppg-fact-note' : ''}`} key={statistic.id}>{imageSource(statistic.image) ? <span className="ppg-fact-icon ppg-fact-custom-image"><img src={imageSource(statistic.image)} alt={imageAlt(statistic.image, bi(statistic.label))} loading="lazy" /></span> : <span className="ppg-fact-icon"><StatisticIcon size={21} /></span>}<div><strong>{bi(statistic.value)}</strong><span>{bi(statistic.label)}</span>{bi(statistic.note) && <small>{bi(statistic.note)}</small>}</div></article>
      })}</div> : <p className="ppg-home-empty-state">No company statistics have been published for this section yet.</p>}
      {(action.visible || extraAction.visible) && <div className="ppg-facts-action">{action.visible && <a className={`ppg-button ${action.className}`} href={href(action.href, '/about')} target={action.target} rel={buttonRel(action.target)}>{action.label} <ArrowRight size={16} /></a>}{extraAction.visible && <a className={`ppg-button ${extraAction.className}`} href={href(extraAction.href, '/contact')} target={extraAction.target} rel={buttonRel(extraAction.target)}>{extraAction.label} <ArrowRight size={16} /></a>}</div>}
    </div>
  </section>
}

function renderVisaFeature(section: AnySection) {
  const body = sectionBody(section)
  const action = button(section, 'Explore visa support', '/services/visa-processing')
  const extraAction = secondaryButton(section, 'Contact us', '/contact')
  return <section className="ppg-visa-banner" aria-label={bi(section.heading, 'Visa processing service feature')} key={section.sectionId || 'home-visa'}>
    <div className="ppg-visa-banner-photo" /><div className="ppg-visa-banner-overlay" />
    <div className="ppg-container ppg-visa-banner-inner">
      <PpgReveal direction="left" className="ppg-visa-banner-copy"><span className="ppg-kicker">{bi(section.eyebrow)}</span><h2>{bi(section.heading)}</h2>{body.map((paragraph, index) => <p key={index}>{paragraph}</p>)}{action.visible && <a className={`ppg-button ${action.className}`} href={href(action.href, '/services/visa-processing')} target={action.target} rel={buttonRel(action.target)}>{action.label} <ArrowUpRight size={16} /></a>}{extraAction.visible && <a className={`ppg-button ${extraAction.className}`} href={href(extraAction.href, '/contact')} target={extraAction.target} rel={buttonRel(extraAction.target)}>{extraAction.label} <ArrowRight size={16} /></a>}</PpgReveal>
      <PpgReveal direction="right" className="ppg-visa-banner-visual">{section.image?.src && <img src={imageSource(section.image)} alt={imageAlt(section.image)} loading="lazy" />}<span className="ppg-visa-banner-stamp"><Globe2 size={22} /><small>{bi(field(section, 'stampLabel'), 'UK VISA SUPPORT')}</small></span><span className="ppg-visa-banner-note">{bi(field(section, 'visualCaption'), 'INFORMATION · DOCUMENTS · APPLICATION SUPPORT')}</span></PpgReveal>
    </div>
  </section>
}

function renderMarquee(section: AnySection) {
  const items = Array.isArray(section.items) ? section.items.map((item: unknown) => bi(record(item).title)).filter(Boolean) : []
  const loop = items.length ? [...items, ...items] : []
  return <section className="ppg-marquee-block" key={section.sectionId || 'home-marquee'}>
    {(bi(section.eyebrow) || bi(section.heading) || bi(field(section, 'introBody'))) && <div className="ppg-container ppg-marquee-intro">{bi(section.eyebrow) && <p className="ppg-kicker">{bi(section.eyebrow)}</p>}{bi(section.heading) && <h2>{bi(section.heading)}</h2>}{bi(field(section, 'introBody')) && <p>{bi(field(section, 'introBody'))}</p>}</div>}
    {loop.length ? <div className="ppg-marquee" aria-label={bi(section.heading, 'People Pulse Global services')}><div className="ppg-marquee-track">{loop.map((item, index) => <Fragment key={`${item}-${index}`}><span>{item}</span>{index < loop.length - 1 && <i />}</Fragment>)}</div></div> : <div className="ppg-container"><p className="ppg-home-empty-state">No service highlights have been added to this section yet.</p></div>}
  </section>
}

function renderAbout(section: AnySection, content: CmsContent) {
  const body = sectionBody(section)
  return <section className="ppg-section ppg-about ppg-about-restored" id="about" key={section.sectionId || 'home-about'}>
    <div className="ppg-container ppg-about-grid">
      <div className="ppg-about-visual">{section.image?.src && <img src={imageSource(section.image)} alt={imageAlt(section.image)} loading="lazy" />}<div className="ppg-about-stamp"><span>{bi(field(section, 'stampTop'), 'PEOPLE PULSE')}</span><strong>{bi(field(section, 'stampBottom'), 'GLOBAL LTD')}</strong><small>{bi(field(section, 'stampNote'), 'PEOPLE · BUSINESS · COMMUNITY')}</small></div><div className="ppg-about-visual-note"><span>01</span><strong>{bi(field(section, 'visualNote'), 'Professional services with a people-first approach')}</strong></div></div>
      <div className="ppg-about-copy"><p className="ppg-kicker">{bi(section.eyebrow)}</p><h2>{bi(section.heading)}</h2>{body.map((paragraph, index) => <p key={index}>{index === 0 ? shortCopy(paragraph, 240) : paragraph}</p>)}{content.company.mission && <div className="ppg-mission-note"><span>{bi(field(section, 'missionLabel'), 'OUR MISSION')}</span><p>{content.company.mission}</p></div>}<a className="ppg-inline-action" href={href(field(section, 'actionHref'), '/about')}>{bi(field(section, 'actionLabel'), 'Get to know our approach')} <ArrowUpRight size={16} /></a></div>
    </div>
  </section>
}

function renderServices(section: AnySection, content: CmsContent) {
  const services = usePageItems(publishedCollectionSection(section), content.services, 12)
  const operationByService: Record<string, string> = {
    'recruitment-employment': 'candidate-coordination',
    'temporary-staffing': 'candidate-coordination',
    'commercial-cleaning': 'cleaning-delivery',
    'community-business-support': 'community-coordination',
    'visa-processing': 'visa-application-support',
  }
  const templateServices: PpgTemplateCatalogueService[] = services.map((service) => {
    const visual = serviceVisuals[service.id]
    const operation = content.operations.find((entry) => entry.id === operationByService[service.id])
    return {
      id: service.id,
      name: service.name,
      tagline: service.tagline,
      description: service.description,
      sicCode: service.sicCode,
      design: service.sectionDesign,
      image: imageSource(service.image) || visual?.image,
      imageAlt: service.imageAlt || visual?.alt || service.name,
      note: service.id === 'visa-processing' ? 'General guidance only. Individual visa decisions need regulated immigration advice.' : undefined,
      features: service.features || [],
      audiences: service.audiences || [],
      processSteps: operation?.steps || [],
      offerings: (service.children || []).map((child) => ({
        id: child.id,
        name: child.name,
        tagline: child.tagline,
        category: child.serviceCategory,
        categoryDescription: child.categoryDescription,
        description: child.description,
        href: `/services/${service.id}/${child.id}`,
      })),
    }
  })
  return <section className="ppg-section ppg-services ppg-services-restoreds" id="services" key={section.sectionId || 'home-services'}>
    <div className="ppg-container">
      <PpgTemplateSectionHeading eyebrow={bi(section.eyebrow)} title={bi(section.heading)} description={bi(field(section, 'introBody'))} />
    </div>
    <PpgTemplateServiceCatalogue services={templateServices} motion={section.serviceMotion} />
  </section>
}

function renderSectors(section: AnySection, content: CmsContent) {
  const manualItems = Array.isArray(section.items) ? section.items.map((item: unknown) => record(item)).filter((item) => bi(item.title)) : []
  const hasLegacyManualItems = !section.dataSource && section.contentCollection?.enabled !== true && manualItems.length > 0
  const manualMode = section.dataSource === 'manual' || hasLegacyManualItems
  const useDatabase = !manualMode
  // Published-feed mode is authoritative even for legacy sections whose stored collection flag was omitted.
  const sourceServices = useDatabase ? usePageItems(publishedCollectionSection(section), content.services, 12) : []
  const sectors = manualMode
    ? manualItems
    : Array.from(new Set(sourceServices.flatMap((service) => service.sectors))).slice(0, sectionCollectionLimit(section, 8)).map((title) => ({ title }))
  return <section className="ppg-sectors-section" key={section.sectionId || 'home-sectors'}><div className="ppg-container">
    <div className="ppg-section-heading ppg-sectors-heading"><div><p className="ppg-kicker">{bi(section.eyebrow)}</p><h2>{bi(section.heading)}</h2></div><p>{bi(field(section, 'introBody'))}</p></div>
    {sectors.length ? <div className="ppg-sector-grid">{sectors.map((sector: any, index: number) => {
      const Icon = sectorIcons[index % sectorIcons.length]
      const title = bi(sector.title)
      const image = imageSource(sector.image)
      const card = <><span className="ppg-sector-icon">{image ? <img src={image} alt={imageAlt(sector.image, title)} loading="lazy" /> : sector.icon ? <span aria-hidden="true">{bi(sector.icon)}</span> : <Icon size={23} />}</span><div><span>{bi(sector.tag, `${bi(field(section, 'itemPrefix'), 'SECTOR')} ${String(index + 1).padStart(2, '0')}`)}</span><h3>{title}</h3>{bi(sector.body) && <p>{bi(sector.body)}</p>}{Array.isArray(sector.chips) && sector.chips.length > 0 && <small>{sector.chips.map((chip: any) => bi(chip)).filter(Boolean).join(' · ')}</small>}</div>{sector.href && <ArrowUpRight size={17} />}</>
      return <PpgReveal key={String(sector.id || title || index)} delay={(index % 3) * .045} className="ppg-sector-reveal">{sector.href ? <a className="ppg-sector-card" href={href(sector.href, '#services')}>{card}</a> : <article className="ppg-sector-card">{card}</article>}</PpgReveal>
    })}</div> : <p className="ppg-home-empty-state">No service sectors have been added to this section yet.</p>}
  </div></section>
}

function renderOperations(section: AnySection, content: CmsContent) {
  const operations = usePageItems(publishedCollectionSection(section), content.operations, 12)
  return <section className="ppg-section ppg-operations ppg-operations-restored" id="operations" key={section.sectionId || 'home-operations'}><div className="ppg-container"><div className="ppg-section-heading ppg-heading-light"><div><p className="ppg-kicker">{bi(section.eyebrow)}</p><h2>{bi(section.heading)}</h2></div><p>{bi(field(section, 'introBody'))}</p></div>{operations.length ? <PpgStepsCarousel operations={operations} /> : <p className="ppg-home-empty-state ppg-home-empty-state-light">No published process steps are assigned to this section yet.</p>}</div></section>
}

function renderCommunity(section: AnySection, content: CmsContent) {
  const projects = usePageItems(publishedCollectionSection(section), content.communityProjects, 6)
  return <section className="ppg-section ppg-community ppg-community-restored" id="community" key={section.sectionId || 'home-community'}><div className="ppg-container">
    <div className="ppg-section-heading"><div><p className="ppg-kicker">{bi(section.eyebrow)}</p><h2>{bi(section.heading)}</h2></div><p>{bi(field(section, 'introBody'))}</p></div>
    {projects.length ? <div className="ppg-project-grid">{projects.map((project: any, index: number) => { const Icon = communityIcons[index % communityIcons.length]; const suppliedImage = imageSource(project.image); const image = suppliedImage || projectImages[index % projectImages.length]; return <PpgReveal key={project.id} delay={(index % 3) * .06}><article className="ppg-project-card ppg-project-card-visual"><div className="ppg-project-card-image"><img src={image} alt={suppliedImage ? project.title : ''} loading="lazy" /></div><div className="ppg-project-card-top"><span>{String(index + 1).padStart(2, '0')}</span><span className="ppg-project-icon"><Icon size={24} /></span></div><h3>{project.title}</h3><p>{project.description}</p><div className="ppg-project-rule" /></article></PpgReveal> })}</div> : <p className="ppg-home-empty-state">No published community initiatives are assigned to this section yet.</p>}
    {projects.length > 0 && <div className="ppg-community-commitment"><span className="ppg-community-commitment-icon"><ShieldCheck size={23} /></span><span><strong>{bi(field(section, 'commitmentTitle'), 'Transparency & responsible fundraising')}</strong><small>{bi(field(section, 'commitmentBody'), 'We aim to maintain transparent fundraising arrangements, clear project information and appropriate records. Activities undertaken on behalf of registered charities or specific charitable projects are subject to relevant agreements, permissions and applicable requirements.')}</small></span></div>}
  </div></section>
}

function renderMissionVisionValues(section: AnySection, content: CmsContent) {
  const manualItems = (Array.isArray(section.items) ? section.items.map((item: unknown, index: number) => ({
    ...record(item), id: String(record(item).id || `manual-mvv-${index}`),
    title: bi(record(item).title), description: bi(record(item).body), tag: bi(record(item).tag),
  })) : []).filter((item) => item.title || item.description)
  const legacyManualMode = !section.dataSource && section.contentCollection?.enabled !== true && manualItems.length > 0
  const portfolioMode = section.dataSource !== 'manual' && !legacyManualMode
  const items = portfolioMode
    ? [
        ...(content.company.mission ? [{ id: 'portfolio-mission', tag: 'MISSION', title: 'Our mission', description: content.company.mission }] : []),
        ...(content.company.vision ? [{ id: 'portfolio-vision', tag: 'VISION', title: 'Our vision', description: content.company.vision }] : []),
        ...content.company.values.map((value) => ({ ...value, tag: 'OUR VALUES' })),
      ]
    : manualItems
  return <section className="ppg-section ppg-mvv-section ppg-template-mission" id="mission-vision-values" key={section.sectionId || 'home-mission-vision-values'}>
    <div className="ppg-container">
      <PpgTemplateMissionSection eyebrow={bi(section.eyebrow, 'OUR PURPOSE')} title={bi(section.heading)} intro={bi(field(section, 'introBody'))} items={items.map((item: any, index: number) => ({ id: item.id || `mvv-${index}`, title: bi(item.title), description: bi(item.description), tag: bi(item.tag, `0${index + 1}`) }))} />
      {!items.length && <p className="ppg-home-empty-state">{portfolioMode ? 'Mission, vision and organizational values have not been published in Portfolio settings yet.' : 'No mission, vision or values cards have been added to this section yet.'}</p>}
    </div>
  </section>
}

function renderLocations(section: AnySection, locations: Branch[], locationsDocumentUrl: string) {
  return <section className="ppg-section ppg-home-locations" id="locations" key={section.sectionId || 'home-locations'}>
    <div className="ppg-container">
      <div className="ppg-section-heading"><div><p className="ppg-kicker">{bi(section.eyebrow, 'OUR LOCATIONS')}</p><h2>{bi(section.heading, 'Office locations')}</h2></div><p>{bi(field(section, 'introBody'))}</p></div>
      {locations.length ? <div className="ppg-home-location-grid">{locations.map((office) => {
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${office.lat},${office.lng}`)}`
        return <article className="ppg-home-location-card" key={office.id}>
          <div className="ppg-home-location-card-top"><span className="ppg-home-location-icon"><MapPin size={21} /></span><span className="ppg-home-location-kind">{office.kind === 'head' ? 'Head office' : 'Branch office'}</span></div>
          <h3>{bi(office.name)}</h3>
          <p className="ppg-home-location-region">{[bi(office.district), bi(office.division)].filter(Boolean).join(', ')}</p>
          {office.address && bi(office.address) && <p className="ppg-home-location-address">{bi(office.address)}</p>}
          {office.manager && (bi(office.manager.name) || office.manager.phone || office.manager.email) && <div className="ppg-home-location-manager">{bi(office.manager.name) && <strong>{bi(office.manager.name)}</strong>}{bi(office.manager.title) && <span>{bi(office.manager.title)}</span>}{office.manager.phone && <a href={`tel:${office.manager.phone.replace(/[^+\d]/g, '')}`}>{office.manager.phone}</a>}{office.manager.email && <a href={`mailto:${office.manager.email}`}>{office.manager.email}</a>}</div>}
          <a className="ppg-home-location-directions" href={mapUrl} target="_blank" rel="noreferrer">Get directions <ArrowUpRight size={15} /></a>
        </article>
      })}</div> : <p className="ppg-home-empty-state">No office or branch locations have been published in Website Essentials yet.</p>}
      {locationsDocumentUrl && <p className="ppg-home-locations-document"><a href={locationsDocumentUrl} target="_blank" rel="noreferrer">Download working locations and branch offices <ArrowUpRight size={15} /></a></p>}
    </div>
  </section>
}

function renderReasons(section: AnySection, content: CmsContent) {
  const manualReasons = (Array.isArray(section.items) ? section.items.map((item: unknown, index: number) => ({ ...record(item), id: String(record(item).id || `manual-reason-${index}`), title: bi(record(item).title), description: bi(record(item).body) })) : []).filter((item) => item.title || item.description)
  const hasLegacyManualReasons = !section.dataSource && section.contentCollection?.enabled !== true && manualReasons.length > 0
  const usesDatabase = section.dataSource !== 'manual' && !hasLegacyManualReasons
  const reasons = usesDatabase ? usePageItems(publishedCollectionSection(section), content.reasons, 8) : manualReasons
  const featureItems = reasons.map((reason: any, index: number) => ({
    id: String(reason.id || `reason-${index}`),
    title: bi(reason.title),
    description: bi(reason.description),
    tag: bi(reason.tag),
    image: imageSource(reason.image),
    href: reason.href ? href(reason.href, '#contact') : undefined,
  }))
  return <section className="ppg-section ppg-why ppg-why-restored ppg-template-why" id="why-choose-us" key={section.sectionId || 'home-why'}><div className="ppg-container">
    <PpgTemplateSectionHeading eyebrow={bi(section.eyebrow)} title={bi(section.heading)} description={bi(field(section, 'introBody'))} />
    <PpgTemplateFeatureGrid items={featureItems} emptyText="No reasons or principles have been added to this section yet." />
  </div></section>
}


function selectedFeedItems(section: AnySection, items: FeedItem[], fallback: number): FeedItem[] {
  const managedEditorialFeed = ['news', 'stories', 'newsFeed', 'successStories'].includes(String(section.homeComponent || ''))
  if (!managedEditorialFeed && !collectionEnabled(section)) return []
  const selected = record(section.contentCollection).selectedRecordIds
  // Respect the editor's explicit empty selection instead of reverting to every record.
  const hasExplicitSelection = Array.isArray(selected)
  const selectedSet = hasExplicitSelection ? new Set(selected.map(String)) : null
  const filtered = selectedSet
    ? items.filter((item) => selectedSet.has(String(item.id)) || selectedSet.has(item.slug))
    : items
  return filtered.slice(0, sectionCollectionLimit(section, fallback))
}

function renderEditorialCollection(section: AnySection, items: FeedItem[], kind: 'news' | 'case-study') {
  const isNews = kind === 'news'
  const root = isNews ? '/news' : '/community/case-studies'
  const heading = bi(section.heading, isNews ? 'News and company updates.' : 'Case studies and stories.')
  const action = button(section, isNews ? 'View all news' : 'View all case studies', root)
  const extraAction = secondaryButton(section, 'Contact us', '/contact')
  return <section className={`ppg-section ppg-editorial-section ${isNews ? 'ppg-home-news-section' : 'ppg-home-case-studies-section'}`} key={section.sectionId || `home-${kind}`}>
    <div className="ppg-container">
      <div className="ppg-section-heading">
        <div><p className="ppg-kicker">{bi(section.eyebrow, isNews ? 'PEOPLE PULSE GLOBAL UPDATES' : 'WORK AND COMMUNITY STORIES')}</p><h2>{heading}</h2></div>
        <p>{bi(section.introBody, bi(section.body, isNews ? 'Company news, service updates and announcements.' : 'Approved examples of our work and community initiatives.'))}</p>
      </div>
      {items.length ? <div className={isNews ? 'ppg-editorial-grid ppg-editorial-grid-news' : 'ppg-editorial-grid ppg-editorial-grid-stories'}>
        {items.map((item, index) => {
          const destination = href(item.href, `${root}/${item.slug}`)
          const title = bi(item.title, item.slug)
          const summary = bi(item.summary)
          const image = imageSource(item.image)
          return <PpgReveal key={`${kind}-${item.id}`} delay={(index % 3) * .05}>
            <article className={`ppg-editorial-card ${isNews ? 'ppg-editorial-card-news' : 'ppg-editorial-card-story'}`}>
              {image && <a className="ppg-editorial-image" href={destination} aria-label={title}><img src={image} alt={title} loading="lazy" /></a>}
              <div className="ppg-editorial-copy">
                {isNews && item.date && <time dateTime={item.date}>{item.date}</time>}
                <h3><a href={destination}>{title}</a></h3>
                {isNews && summary && <p>{shortCopy(summary, 180)}</p>}
                {isNews && <a className="ppg-editorial-link" href={destination}>Read update <ArrowUpRight size={15} /></a>}
              </div>
            </article>
          </PpgReveal>
        })}
      </div> : <p className="ppg-home-empty-state">{isNews ? 'No published news items are available yet.' : 'No approved case studies with published images are available yet.'}</p>}
      {(action.visible || extraAction.visible) && <div className="ppg-editorial-footer">{action.visible && <a className={`ppg-button ${action.className}`} href={href(action.href, root)} target={action.target} rel={buttonRel(action.target)}>{action.label} <ArrowRight size={16} /></a>}{extraAction.visible && <a className={`ppg-button ${extraAction.className}`} href={href(extraAction.href, '/contact')} target={extraAction.target} rel={buttonRel(extraAction.target)}>{extraAction.label} <ArrowRight size={16} /></a>}</div>}
    </div>
  </section>
}

function renderWorkTogether(section: AnySection) {
  const action = button(section, 'Talk to our team', '#contact')
  const extraAction = secondaryButton(section, 'Explore services', '#services')
  return <section className="ppg-work-together" key={section.sectionId || 'home-work-together'}><div className="ppg-container ppg-work-together-inner"><span className="ppg-work-together-mark"><Handshake size={30} /></span><div><p>{bi(section.eyebrow)}</p><h2>{bi(section.heading)}</h2>{bi(section.body) && <p className="ppg-work-together-description">{bi(section.body)}</p>}{bi(field(section, 'audienceLine')) && <span>{bi(field(section, 'audienceLine'))}</span>}</div>{(action.visible || extraAction.visible) && <div className="ppg-work-together-actions">{action.visible && <a className={`ppg-button ${action.className === 'ppg-button-primary' ? 'ppg-button-light' : action.className}`} href={href(action.href, '#contact')} target={action.target} rel={buttonRel(action.target)}>{action.label} <ArrowUpRight size={17} /></a>}{extraAction.visible && <a className={`ppg-button ${buttonVariantClass(record(section.buttonConfig).secondaryVariant, 'ppg-button-light')}`} href={href(extraAction.href, '#services')} target={extraAction.target} rel={buttonRel(extraAction.target)}>{extraAction.label} <ArrowRight size={16} /></a>}</div>}</div></section>
}

function renderContact(section: AnySection, content: CmsContent) {
  const phones = Array.isArray(section.phones) && section.phones.length ? section.phones : [content.company.phone].filter(Boolean)
  const emails = Array.isArray(section.emails) && section.emails.length ? section.emails : content.contactEmails.map((item) => item.email).filter(Boolean)
  const emailEntries = emails.map((email: string, index: number) => {
    const saved = content.contactEmails.find((item) => item.email === email)
    return { id: saved?.id || `contact-email-${index}`, label: saved?.label || 'Contact', email }
  })
  const interests = content.services.map((service) => service.name)
  return <section className="ppg-contact-section ppg-contact-restored" id="contact" key={section.sectionId || 'home-contact'}><div className="ppg-container ppg-contact-grid">
    <div className="ppg-contact-copy"><p className="ppg-kicker">{bi(section.eyebrow)}</p><h2>{bi(section.heading)}</h2>{sectionBody(section).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      <div className="ppg-contact-details"><span><Clock3 size={17} /> {bi(field(section, 'servicePromise'), 'Professional and responsive communication')}</span>{phones.map((phone) => <a href={`tel:${String(phone).replace(/\s/g, '')}`} key={phone}><Phone size={16} /> {phone}</a>)}{emails.slice(0, 1).map((email) => <a href={`mailto:${email}`} key={email}><Mail size={16} /> {email}</a>)}</div>
      <div className="ppg-email-list ppg-email-cards">{emailEntries.map((contact: { id: string; label: string; email: string }, index: number) => { const Icon = index === 1 ? Building2 : index === 2 ? HandHeart : index === 4 ? BriefcaseBusiness : index === 5 ? Users : Mail; return <a key={contact.id} href={`mailto:${contact.email}`}><span className="ppg-email-icon"><Icon size={17} /></span><span className="ppg-email-copy"><small>{contact.label}</small><strong>{contact.email}</strong></span><ArrowUpRight size={15} /></a> })}</div>
    </div>
    <div className="ppg-contact-panel"><div className="ppg-form-heading"><span>{bi(field(section, 'formEyebrow'), 'GET IN TOUCH')}</span><p>{bi(field(section, 'formDescription'), 'Share a little about what you are looking for. The right team will follow up.')}</p></div><PpgContactForm interests={interests.length ? interests : ['General enquiry']} /></div>
  </div></section>
}

export default async function PpgHomePage({ page }: { page: HomePageData }) {
  const homeSections = (page.sections || []) as AnySection[]
  const newsLimit = Math.max(8, ...homeSections.filter((section) => ['news', 'stories', 'newsFeed'].includes(String(section.homeComponent))).map((section) => sectionCollectionLimit(section, 8)))
  const caseStudyLimit = Math.max(8, ...homeSections.filter((section) => section.homeComponent === 'successStories').map((section) => sectionCollectionLimit(section, 8)))
  const emptyContent: CmsContent = {
    schemaVersion: 7,
    company: { name: '', strapline: '', headline: '', introduction: '', mission: '', vision: '', values: [], location: '', phone: '', website: '' },
    services: [], operations: [], communityProjects: [], reasons: [], statistics: [], contactEmails: [], footerNote: '',
  }
  const [content, global, collections, rawWebsiteEssentials] = await Promise.all([
    getPpgSiteContent().catch(() => emptyContent),
    getSiteGlobal().catch(() => null),
    getPpgHomepageCollections(newsLimit, caseStudyLimit).catch(() => ({ news: [], caseStudies: [] })),
    readCmsSettingValue<ExternalValue>('cms-document:website-essentials.json').catch(() => null),
  ])
  const websiteEssentials = normalizeWebsiteEssentials(rawWebsiteEssentials)
  const globalDocument = record(global)
  const contact = record(globalDocument.contactInfo)
  const pageSections = dedupePageSections((([...(page.sections || [])] as AnySection[])
    .filter((section) => section.visible !== false)
    .map((section, index) => ({ ...section, homeComponent: inferHomeComponent(section, index) })) as AnySection[]), '/')
  const sortedSections = pageSections
  const renderSection = (section: AnySection, index: number) => {
    switch (section.homeComponent) {
      case 'hero': return renderHero(section, content)
      case 'growth': return renderStats(section, content)
      case 'visaFeature': return renderVisaFeature(section)
      case 'marquee': return renderMarquee(section)
      case 'about': return renderAbout(section, content)
      // Backward-compatible PPG section identities from Archive(8). These map to
      // the same PPG designs and keep existing homepage content visible.
      case 'services': case 'impactCards': return renderServices(section, content)
      case 'sectors': case 'developmentAreas': return renderSectors(section, content)
      case 'operations': return renderOperations(section, content)
      case 'community': return renderCommunity(section, content)
      case 'why': return renderReasons(section, content)
      case 'missionVisionValues': return renderMissionVisionValues(section, content)
      case 'locations': return renderLocations(section, websiteEssentials.locations, websiteEssentials.documents.locationsPdf.url)
      case 'news': case 'stories': case 'newsFeed': return renderEditorialCollection(section, selectedFeedItems(section, collections.news, 8), 'news')
      case 'successStories': return renderEditorialCollection(section, selectedFeedItems(section, collections.caseStudies, 8), 'case-study')
      case 'workTogether': return renderWorkTogether(section)
      case 'contact': return renderContact({ ...section, phones: section.phones?.length ? section.phones : Array.isArray(contact.phones) ? contact.phones : [], emails: section.emails?.length ? section.emails : Array.isArray(contact.emails) ? contact.emails : content.contactEmails.map((item) => item.email) } as AnySection, content)
      case 'visaAction': {
        const action = button(section, 'Explore visa support', '/services/visa-processing')
        const extraAction = secondaryButton(section, 'Contact us', '/contact')
        return <section className="ppg-home-inline-cta" key={section.sectionId || `home-visa-action-${index}`}><div className="ppg-home-inline-cta-copy">{bi(section.eyebrow) && <p className="ppg-kicker">{bi(section.eyebrow)}</p>}{bi(section.heading) && <h2>{bi(section.heading)}</h2>}{bi(section.body) && <p>{bi(section.body)}</p>}</div>{(action.visible || extraAction.visible) && <div className="ppg-home-inline-cta-actions">{action.visible && <a className={`ppg-button ${action.className}`} href={href(action.href, '/services/visa-processing')} target={action.target} rel={buttonRel(action.target)}>{action.label} <ArrowUpRight size={16} /></a>}{extraAction.visible && <a className={`ppg-button ${extraAction.className}`} href={href(extraAction.href, '/contact')} target={extraAction.target} rel={buttonRel(extraAction.target)}>{extraAction.label} <ArrowRight size={16} /></a>}</div>}</section>
      }
      default: return <PpgCmsSectionView section={section as AnySection} pageTypography={page.typography} pageSlug="/" contactInterests={content.services.map((service) => service.name)} showContactMap={page.showContactMap === true} />
    }
  }
  const applySectionDesign = (section: AnySection, contentNode: ReactNode): ReactNode => {
    if (!section.design || !isValidElement(contentNode)) return contentNode
    const node = contentNode as ReactElement<{ className?: string; style?: CSSProperties; 'data-section-id'?: string; 'data-section-design'?: string; 'data-hide-mobile'?: string; 'data-hide-desktop'?: string }>
    const design = section.design
    const motionClass = design.animation && design.animation !== 'none' ? `ppg-section-motion-${design.animation}` : ''
    return cloneElement(node, {
      className: [node.props.className, motionClass].filter(Boolean).join(' '),
      style: { ...node.props.style, ...sectionDesignStyle(design) },
      'data-section-id': section.sectionId || undefined,
      'data-section-design': 'custom',
      'data-hide-mobile': design.hideOnMobile ? 'true' : undefined,
      'data-hide-desktop': design.hideOnDesktop ? 'true' : undefined,
    })
  }
  return <main className="ppg-homepage-restored" data-page-slug="/" style={pageTypographyStyle(page.typography)}>{sortedSections.map((section, index) => <PpgReveal key={section.sectionId || `${section.homeComponent || section.type}-${index}`} className="ppg-template-section-reveal" delay={(index % 3) * 0.035}>{applySectionDesign(section, renderSection(section, index))}</PpgReveal>)}</main>
}
