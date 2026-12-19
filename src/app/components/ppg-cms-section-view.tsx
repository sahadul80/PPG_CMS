import Link from 'next/link'
import { ArrowRight, BookOpen, BriefcaseBusiness, Building2, Check, Coins, Droplets, Heart, Home, Leaf, Mail, MapPin, Megaphone, Phone, Play, Scale, ShieldCheck, Sun, Users } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import type { ContentCollectionConfig, PageSection, Bilingual, CmsTypography, SectionButtonConfig } from '@cms-kit/core/types/entityType'
import { sectionDesignStyle } from '../lib/ppg-section-design'
import { safeHref, sameCopy, text, typographyStyle } from '../lib/cms-page-utils'
import type { FeedItem } from '@cms-kit/core/content/components'
import PpgContactForm from './ppg-contact-form'
import { PpgTemplateAction, PpgTemplateCard, PpgTemplateIcon, PpgTemplateSectionHeading } from './template/ppg-template-ui'
import { normalizeMediaSrc } from '@cms-kit/core/mediaUrl'

const mediaSrc = (value?: string | null) => normalizeMediaSrc(value)

type ActionVariant = NonNullable<SectionButtonConfig['primaryVariant']>
function actionVariantClass(variant?: ActionVariant, fallback: 'ppg-button-primary' | 'ppg-button-secondary' = 'ppg-button-primary') {
  const classes: Record<ActionVariant, string> = {
    primary: 'ppg-button-primary', accent: 'ppg-button-accent', ghost: 'ppg-button-ghost',
    outline: 'ppg-button-outline', 'outline-light': 'ppg-button-outline-light',
  }
  return variant ? classes[variant] : fallback
}
function ActionLink({ href, children, variant, action, fallback = 'ppg-button-primary', className = '', ariaLabel }: { href?: string; children: ReactNode; variant?: ActionVariant; action?: SectionButtonConfig['action']; fallback?: 'ppg-button-primary' | 'ppg-button-secondary'; className?: string; ariaLabel?: string }) {
  const target = safeHref(href)
  const classes = `ppg-button ${actionVariantClass(variant, fallback)} ${className}`.trim()
  const external = action === 'external' || /^https?:\/\//i.test(target)
  return external
    ? <a href={target} target="_blank" rel="noopener noreferrer" className={classes} aria-label={ariaLabel}>{children}</a>
    : <Link href={target} className={classes} aria-label={ariaLabel}>{children}</Link>
}

const CARD_ICONS = {
  heart: Heart, leaf: Leaf, book: BookOpen, scale: Scale, users: Users, sun: Sun,
  droplets: Droplets, briefcase: BriefcaseBusiness, coins: Coins, building: Building2,
  megaphone: Megaphone, shield: ShieldCheck, check: Check, home: Home,
  'map-pin': MapPin, play: Play, arrow: ArrowRight,
} as const
function CmsItemIcon({ name }: { name?: string }) {
  const Icon = name && Object.prototype.hasOwnProperty.call(CARD_ICONS, name) ? CARD_ICONS[name as keyof typeof CARD_ICONS] : null
  return Icon ? <PpgTemplateIcon className="ppg-cms-card-icon"><Icon size={22} strokeWidth={1.7} /></PpgTemplateIcon> : null
}
function responsiveGridStyle(columns = 3, mobileColumns = 1): CSSProperties {
  return {
    gridTemplateColumns: `repeat(${Math.max(1, Math.min(4, Number(columns) || 3))}, minmax(0, 1fr))`,
    '--ppg-cms-mobile-columns': String(mobileColumns === 2 ? 2 : 1),
  } as CSSProperties
}

export type ResolvedPageSection = PageSection & { resolvedFeedItems?: FeedItem[] }

/* -------------------------------------------------------------------------- */
/* One card for every card-like block: cards, carousel, content feed, collections */
/* -------------------------------------------------------------------------- */
function CmsCard({ image, imageAlt = '', media, icon, tag, lead, title, titleStyle, body, bodyStyle, chips, extra, href, actionLabel = 'Explore', attachment, style, className = '' }: {
  image?: string | null; imageAlt?: string; media?: ReactNode; icon?: string; tag?: string; lead?: ReactNode; title: string; titleStyle?: CSSProperties
  body?: string; bodyStyle?: CSSProperties; chips?: string[]; extra?: ReactNode; href?: string; actionLabel?: string; attachment?: string
  style?: CSSProperties; className?: string
}) {
  return <PpgTemplateCard className={`ppg-cms-card ${className}`.trim()} style={style} linked={Boolean(href)}>
    {image ? <img src={mediaSrc(image)} alt={imageAlt} loading="lazy" /> : media}
    {icon && <CmsItemIcon name={icon} />}
    {tag && <span className="ppg-cms-tag">{tag}</span>}
    {lead}
    <h3 style={titleStyle}>{title}</h3>
    {body && <p style={bodyStyle}>{body}</p>}
    {chips && chips.length > 0 && <ul className="ppg-cms-card-chips">{chips.map((chip, index) => <li key={index}>{chip}</li>)}</ul>}
    {extra}
    {(href || attachment) && <div className="ppg-cms-card-actions">
      {href && <PpgTemplateAction href={safeHref(href)} variant="ghost" className="ppg-cms-card-primary" ariaLabel={`${actionLabel}: ${title}`}>{actionLabel}</PpgTemplateAction>}
      {attachment && <PpgTemplateAction href={safeHref(attachment)} variant="secondary" target="_blank">Open attachment</PpgTemplateAction>}
    </div>}
  </PpgTemplateCard>
}

function DatabaseCollection({ items, config }: { items: FeedItem[]; config: ContentCollectionConfig }) {
  const layout = config.layout || 'grid'
  const gap = Math.max(0, Math.min(64, Number(config.gap) || 24))
  const columns = Math.max(2, Math.min(4, Number(config.columns) || 3))
  const viewportItems = Math.max(1, Math.min(12, Number(config.viewportItems) || 3))
  const style: CSSProperties = layout === 'carousel'
    ? { display: 'flex', gap: `${gap}px`, overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 8 }
    : layout === 'masonry'
      ? { columnCount: columns, columnGap: `${gap}px` }
      : { display: 'grid', gridTemplateColumns: layout === 'list' ? 'minmax(0, 1fr)' : `repeat(${columns}, minmax(0, 1fr))`, gap: `${gap}px` }
  const cardStyle: CSSProperties = layout === 'carousel'
    ? { flex: `0 0 calc((100% - ${(viewportItems - 1) * gap}px) / ${viewportItems})`, minWidth: 220, scrollSnapAlign: 'start' }
    : layout === 'masonry' ? { display: 'inline-block', width: '100%', marginBottom: `${gap}px`, breakInside: 'avoid' } : {}
  const feedStyle = { ...style, '--ppg-feed-mobile-columns': String(config.mobileColumns ?? 1) } as CSSProperties
  return <div className={`ppg-cms-collection-feed ppg-cms-collection-feed-${layout}`} data-layout={layout} data-mobile-layout={config.mobileLayout || 'auto'} style={feedStyle} {...(layout === 'carousel' ? { tabIndex: 0, role: 'region', 'aria-label': 'Scrollable list' } : {})}>
    {items.map((item) => {
      const title = text(item.title, item.slug)
      const facts = [
        item.location?.en, item.employmentType,
        item.vacancies ? `${item.vacancies} ${Number(item.vacancies) === 1 ? 'vacancy' : 'vacancies'}` : '',
        item.salary, item.projectStatus,
      ].filter(Boolean) as string[]
      return <CmsCard
        key={`${item.component}-${item.id}`}
        className="ppg-cms-collection-card" style={cardStyle}
        image={item.image} imageAlt={title}
        tag={item.category?.en}
        media={<div className="ppg-cms-collection-image-placeholder" aria-hidden="true">{item.component.replace('-', ' ')}</div>}
        lead={item.metricValue ? <strong className="ppg-cms-collection-metric">{item.metricValue}</strong> : undefined}
        title={title} body={text(item.summary)}
        extra={<>
          {(facts.length > 0 || item.metadata?.length) ? <ul className="ppg-cms-collection-meta">
            {facts.map((fact) => <li key={fact}>{fact}</li>)}
            {item.metadata?.map((entry) => <li key={`${entry.label}-${entry.value}`}><strong>{entry.label}:</strong> {entry.value}</li>)}
          </ul> : null}
          {(item.deadline || item.date) && <small className="ppg-cms-collection-date">{item.deadline ? `Apply by ${item.deadline}` : item.date}</small>}
        </>}
        href={item.href} attachment={item.attachment}
      />
    })}
  </div>
}

/** Inline CTA / donation buttons driven by the section's button config. */
function SectionButtons({ section, donation = false }: { section: ResolvedPageSection & Record<string, any>; donation?: boolean }) {
  const config: Partial<SectionButtonConfig> = section.buttonConfig || {}
  if (config.visible === false) return null
  if (donation) {
    return <ActionLink href={config.href || '/contact'} variant={config.primaryVariant} action={config.action}>{text(config.label, 'Contact our team')}</ActionLink>
  }
  const mode = config.mode || (section.secondary ? 'both' : 'primary')
  const primaryLabel = text(config.label, text(section.primary?.label, 'Learn more'))
  const primaryHref = config.href || section.primary?.href
  const hasSecondary = section.secondary || config.secondaryHref || config.secondaryLabel
  const secondaryLabel = text(config.secondaryLabel, text(section.secondary?.label, 'More information'))
  const secondaryHref = mode === 'secondary' ? (config.secondaryHref || section.secondary?.href || config.href) : (config.secondaryHref || section.secondary?.href)
  return <>
    {mode !== 'secondary' && <ActionLink href={primaryHref} variant={config.primaryVariant} action={config.action}>{primaryLabel}</ActionLink>}
    {(mode === 'secondary' || mode === 'both') && hasSecondary && <ActionLink href={secondaryHref} variant={config.secondaryVariant} action={config.secondaryAction} fallback="ppg-button-secondary">{secondaryLabel}</ActionLink>}
  </>
}

/* -------------------------------------------------------------------------- */
/* Section resolution: single source of truth for "is there anything to show?" */
/* -------------------------------------------------------------------------- */
function resolveSection(section: ResolvedPageSection, pageSlug: string) {
  const raw = section as PageSection & Record<string, any>
  const items: any[] = Array.isArray(raw.items) ? raw.items : []
  const headers: any[] = Array.isArray(raw.headers) ? raw.headers : []
  const rows: any[][] = Array.isArray(raw.rows) ? raw.rows : []
  const phones: string[] = Array.isArray(raw.phones) ? raw.phones : []
  const emails: string[] = Array.isArray(raw.emails) ? raw.emails : []
  const locations: any[] = Array.isArray(raw.locations) ? raw.locations : []
  const bodyParts: any[] = Array.isArray(raw.body) ? raw.body : raw.body ? [raw.body] : []
  const collectionConfig = section.contentCollection
  const hasExplicitSelection = Array.isArray(collectionConfig?.selectedRecordIds)
  // contentFeed sections are live by default unless the editor explicitly turns
  // the feed off. Other section types require an enabled collection setting.
  const collectionEnabled = section.type === 'contentFeed' ? collectionConfig?.enabled !== false : collectionConfig?.enabled === true
  // If the feed is empty but the editor has authored manual cards, keep those
  // cards visible. An explicit record selection (including []) remains authoritative.
  const liveCollection = collectionEnabled && Array.isArray(section.resolvedFeedItems)
    && (section.resolvedFeedItems.length > 0 || hasExplicitSelection || items.length === 0)

  let hasContent = true
  if (liveCollection) hasContent = (section.resolvedFeedItems || []).length > 0
  else switch (section.type) {
    case 'richText': hasContent = bodyParts.some((part) => text(part)) || Boolean(section.image?.src); break
    case 'stats': case 'cards': case 'gallery': case 'timeline': case 'noticeList': case 'carousel': case 'contentFeed': case 'reports':
      hasContent = items.length > 0; break
    case 'table': hasContent = headers.length > 0 && rows.length > 0; break
    case 'video': hasContent = Boolean(section.embedUrl || section.sourceUrl || section.poster || bodyParts.length); break
    case 'contact': hasContent = Boolean(text(section.address) || phones.length || emails.length || locations.length || pageSlug === '/contact'); break
  }
  return { raw, items, headers, rows, phones, emails, locations, bodyParts, collectionConfig, liveCollection, hasContent }
}

/** Public pages hide sections that have nothing to show (no more "No cards have been added" notices). */
export function sectionHasContent(section: ResolvedPageSection, pageSlug: string) {
  return section.visible !== false && resolveSection(section, pageSlug).hasContent
}

export default function PpgCmsSectionView({ section, pageTypography, pageSlug, contactInterests, showContactMap, pageTitle, pageSubtitle, anchorId }: {
  section: ResolvedPageSection; pageTypography?: CmsTypography; pageSlug: string; contactInterests: string[]; showContactMap: boolean
  /** Used to avoid repeating the page's own title / subtitle as the first section's heading. */
  pageTitle?: string; pageSubtitle?: string; anchorId?: string
}) {
  if (section.visible === false) return null
  const { items, headers, rows, phones, emails, locations, bodyParts, collectionConfig, liveCollection, hasContent } = resolveSection(section, pageSlug)
  if (!hasContent) return null
  const heading = text('heading' in section ? section.heading : undefined)
  const eyebrow = text('eyebrow' in section ? section.eyebrow : undefined)
  const intro = text('introBody' in section ? section.introBody : undefined)
  const showHeading = Boolean(heading) && !sameCopy(heading, pageTitle)
  const showIntro = Boolean(intro) && !sameCopy(intro, pageSubtitle)
  const collectionDisplayConfig: ContentCollectionConfig = {
    enabled: true,
    component: collectionConfig?.component || ((section as any).components?.[0] as ContentCollectionConfig['component'] | undefined) || 'service',
    maxItems: collectionConfig?.maxItems ?? 12,
    layout: collectionConfig?.layout || 'grid',
    mobileLayout: collectionConfig?.mobileLayout || 'auto',
    mobileColumns: collectionConfig?.mobileColumns || 1,
    columns: collectionConfig?.columns || 3,
    gap: collectionConfig?.gap ?? 24,
    viewportItems: collectionConfig?.viewportItems || 3,
    showSearch: collectionConfig?.showSearch ?? false,
    showCategoryFilter: collectionConfig?.showCategoryFilter ?? false,
    showYearFilter: collectionConfig?.showYearFilter ?? false,
    selectedRecordIds: collectionConfig?.selectedRecordIds,
  }
  const sectionTypography = section.typography || pageTypography
  const headingStyle = typographyStyle(section.headingTypography || sectionTypography)
  const eyebrowStyle = typographyStyle(section.eyebrowTypography || sectionTypography)
  const bodyStyle = typographyStyle(section.bodyTypography || sectionTypography)
  const homeComponent = section.homeComponent || ''
  const design = section.design
  const sectionClass = `ppg-cms-section ppg-template-cms-section ppg-cms-section-${section.type}${homeComponent ? ` ppg-cms-home-component-${homeComponent}` : ''}${design?.animation && design.animation !== 'none' ? ` ppg-section-motion-${design.animation}` : ''}`
  const isHomeHero = homeComponent === 'hero' && section.type === 'carousel'
  const sectionStyle = { ...typographyStyle(sectionTypography), ...sectionDesignStyle(design), ...(design?.animation ? { animationDuration: `${Math.max(100, Math.min(3000, Number(design.animationDuration) || 600))}ms`, animationDelay: `${Math.max(0, Math.min(2000, Number(design.animationDelay) || 0))}ms` } : {}) }
  const itemTitleStyle = (item: any) => item.titleTypography ? typographyStyle(item.titleTypography) : headingStyle
  const itemBodyStyle = (item: any) => item.bodyTypography ? typographyStyle(item.bodyTypography) : bodyStyle
  const chipsOf = (item: any) => Array.isArray(item.chips) ? item.chips.map((chip: string | Bilingual) => text(chip)) : undefined
  const type = liveCollection ? null : section.type
  const s = section as PageSection & Record<string, any>

  return <section id={anchorId} className={sectionClass} data-section-id={section.sectionId || undefined} data-section-design={design ? 'custom' : undefined} data-hide-mobile={design?.hideOnMobile ? 'true' : undefined} data-hide-desktop={design?.hideOnDesktop ? 'true' : undefined} style={sectionStyle}>
    {(!isHomeHero && (eyebrow || showHeading || showIntro)) && <PpgTemplateSectionHeading className="ppg-cms-section-heading" eyebrow={eyebrow} eyebrowStyle={eyebrowStyle} title={showHeading ? heading : undefined} titleStyle={headingStyle} description={showIntro ? intro : undefined} descriptionStyle={bodyStyle} />}
    {isHomeHero && showIntro && <p className="ppg-cms-intro" style={bodyStyle}>{intro}</p>}
    {liveCollection && <DatabaseCollection items={section.resolvedFeedItems || []} config={collectionDisplayConfig} />}

    {type === 'richText' && <div className={`ppg-cms-richtext${s.reverse ? ' ppg-cms-richtext-reverse' : ''}${s.image?.src ? ' has-media' : ''}`}><div className="ppg-cms-richtext-copy" style={bodyStyle}>{bodyParts.filter((part) => !sameCopy(text(part), pageSubtitle)).map((paragraph, index) => <p key={index}>{text(paragraph)}</p>)}</div>{s.image?.src && <img src={mediaSrc(s.image.src)} alt={text(s.image.alt)} loading="lazy" />}</div>}

    {type === 'stats' && <div className="ppg-cms-grid ppg-cms-stats">{items.map((item, index) => <article key={index}>{item.image?.src ? <img className="ppg-cms-stat-image" src={mediaSrc(item.image.src)} alt={text(item.image.alt, text(item.label))} loading="lazy" /> : <CmsItemIcon name={item.icon} />}<strong>{item.value}</strong><h3>{text(item.label)}</h3>{item.note && <p style={bodyStyle}>{text(item.note)}</p>}</article>)}</div>}

    {type === 'cards' && <div className={`ppg-cms-grid ppg-cms-cards-${s.variant || 'default'}`} data-mobile-layout={s.mobileLayout || 'auto'} style={responsiveGridStyle(s.columns || 3, s.mobileColumns || 1)}>{items.map((item, index) => <CmsCard key={index} image={item.image?.src} imageAlt={text(item.image?.alt)} icon={item.icon} tag={item.tag ? text(item.tag) : undefined} title={text(item.title)} titleStyle={itemTitleStyle(item)} body={item.body ? text(item.body) : undefined} bodyStyle={itemBodyStyle(item)} chips={chipsOf(item)} href={item.href} />)}</div>}

    {type === 'carousel' && (isHomeHero
      ? <div className="ppg-cms-home-hero-slides">{items.map((item, index) => <article className="ppg-cms-home-hero-slide" key={`${section.sectionId || 'hero'}-${index}`}>{item.image?.src && <img src={mediaSrc(item.image.src)} alt={text(item.image.alt)} loading={index === 0 ? 'eager' : 'lazy'} />}<div className="ppg-cms-home-hero-slide-copy">{item.tag && <span className="ppg-cms-tag">{text(item.tag)}</span>}<h2 style={itemTitleStyle(item)}>{text(item.title)}</h2>{item.body && <p style={itemBodyStyle(item)}>{text(item.body)}</p>}{item.href && <ActionLink href={item.href}>Explore</ActionLink>}</div></article>)}</div>
      : <div className={`ppg-cms-carousel-track ppg-cms-carousel-track-${s.presentation || 'collection'}`} data-mobile-layout={s.mobileLayout || 'auto'} style={responsiveGridStyle(section.contentCollection?.columns || 3, section.contentCollection?.mobileColumns || 1)} tabIndex={0} role="region" aria-label={heading || 'Scrollable list'}>{items.map((item, index) => <CmsCard key={index} className="ppg-cms-carousel-card" image={item.image?.src} imageAlt={text(item.image?.alt)} tag={item.tag ? text(item.tag) : undefined} title={text(item.title)} titleStyle={itemTitleStyle(item)} body={item.body ? text(item.body) : undefined} bodyStyle={itemBodyStyle(item)} href={item.href} />)}</div>)}

    {type === 'contentFeed' && <div className="ppg-cms-grid">{items.map((item) => <CmsCard key={`${item.component}-${item.id}`} image={item.image} title={text(item.title)} body={text(item.summary)} bodyStyle={bodyStyle} href={item.href} actionLabel="Read more" />)}</div>}

    {type === 'gallery' && <div className="ppg-cms-grid ppg-cms-gallery-grid" data-mobile-layout={s.mobileLayout || 'auto'} style={responsiveGridStyle(s.columns || 3, s.mobileColumns || 1)}>{items.map((item, index) => <figure className="ppg-cms-card" key={index}><img src={mediaSrc(item.src)} alt={text(item.alt)} loading="lazy" />{item.caption && <figcaption>{text(item.caption)}</figcaption>}</figure>)}</div>}

    {type === 'timeline' && <ol className={`ppg-cms-timeline${s.variant === 'journey' ? ' ppg-cms-timeline-journey' : ''}`}>{items.map((item, index) => <li key={index}><strong>{item.year}</strong><h3 style={headingStyle}>{text(item.title)}</h3><p style={bodyStyle}>{text(item.body)}</p>{item.details?.map((detail: string | Bilingual, detailIndex: number) => <p key={detailIndex} style={bodyStyle}>{text(detail)}</p>)}</li>)}</ol>}

    {type === 'table' && <div className="ppg-cms-table-wrap" tabIndex={0} role="region" aria-label={heading || 'Data table'}><table className="ppg-cms-table"><thead><tr>{headers.map((header, index) => <th scope="col" key={index}>{text(header)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex} data-label={text(headers[cellIndex])}>{text(cell)}</td>)}</tr>)}</tbody></table></div>}

    {type === 'video' && <div className="ppg-cms-video">
      {bodyParts.length > 0 && <p style={bodyStyle}>{bodyParts.map((part) => text(part)).join(' ')}</p>}
      {s.embedUrl
        ? <iframe src={safeHref(s.embedUrl)} title={heading || 'Video'} loading="lazy" allowFullScreen />
        : (s.sourceUrl || s.poster) ? <a className="ppg-cms-video-link" href={safeHref(s.sourceUrl || s.poster)} target="_blank" rel="noopener noreferrer">{s.poster && <img className="ppg-cms-video-poster" src={mediaSrc(s.poster)} alt="" loading="lazy" />}<span><Play size={16} aria-hidden="true" /> Watch video</span></a> : null}
    </div>}

    {type === 'cta' && <div className="ppg-cms-cta">{text(s.body) && <p style={bodyStyle}>{text(s.body)}</p>}<div><SectionButtons section={section} /></div></div>}

    {type === 'noticeList' && <div className="ppg-cms-list">{items.map((item, index) => <article key={index}>{item.date && <time>{item.date}</time>}<h3>{text(item.title)}</h3>{item.body && <p style={bodyStyle}>{text(item.body)}</p>}{item.href && <PpgTemplateAction href={safeHref(item.href)} variant="ghost" ariaLabel={`Read more: ${text(item.title)}`}>Read more</PpgTemplateAction>}</article>)}</div>}

    {type === 'reports' && <div className="ppg-cms-list">{items.map((item, index) => <article key={index}><h3>{text(item.title)}</h3>{item.description && <p style={bodyStyle}>{text(item.description)}</p>}{item.publishedAt && <time>{item.publishedAt}</time>}{item.file && <PpgTemplateAction className="ppg-cms-report-link" href={safeHref(item.file)} variant="ghost" target="_blank">Open report</PpgTemplateAction>}</article>)}</div>}

    {type === 'contact' && <div className="ppg-cms-contact">
      {(text(s.address) || phones.length > 0 || emails.length > 0) && <ul className="ppg-cms-contact-list">
        {text(s.address) && <li><MapPin size={18} aria-hidden="true" /><span style={bodyStyle}>{text(s.address)}</span></li>}
        {phones.map((phone) => <li key={phone}><Phone size={18} aria-hidden="true" /><a href={`tel:${phone}`}>{phone}</a></li>)}
        {emails.map((email) => <li key={email}><Mail size={18} aria-hidden="true" /><a href={`mailto:${email}`}>{email}</a></li>)}
      </ul>}
      {locations.length > 0 && <div className="ppg-cms-grid ppg-cms-location-cards">{locations.map((location, index) => <article className="ppg-cms-card" key={`${text(location.name, `location-${index}`)}-${index}`}><h3>{text(location.name)}</h3><p>{text(location.address)}</p>{location.phone && <p><a href={`tel:${location.phone}`}>{location.phone}</a></p>}{location.email && <p><a href={`mailto:${location.email}`}>{location.email}</a></p>}{location.mapQuery && <a className="ppg-cms-directions" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.mapQuery)}`} target="_blank" rel="noopener noreferrer">Get directions <ArrowRight size={14} aria-hidden="true" /></a>}</article>)}</div>}
      {showContactMap && locations.some((location) => location.mapQuery) && <div className="ppg-cms-location-map"><iframe className="ppg-cms-location-map-frame" title="Location map" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(locations.find((location) => location.mapQuery)?.mapQuery || '')}&output=embed`} referrerPolicy="no-referrer-when-downgrade" /></div>}
      {pageSlug === '/contact' && <div className="ppg-cms-contact-form-section" id="contact-form"><PpgContactForm interests={contactInterests} /></div>}
    </div>}

    {type === 'donation' && <div className="ppg-template-donation-panel">
      <span className="ppg-template-donation-icon"><Heart size={25} aria-hidden="true" /></span>
      <div className="ppg-template-donation-copy"><span className="ppg-template-eyebrow">COMMUNITY SUPPORT</span><h3>{heading || 'Support a meaningful initiative'}</h3>{bodyParts.map((part, index) => <p key={index}>{text(part)}</p>)}</div>
      <div className="ppg-template-donation-action"><SectionButtons section={section} donation /></div>
    </div>}

    {type === 'diagram' && <div className={`ppg-template-diagram ppg-template-diagram-${s.variant || 'impact'}`}>
      <div className="ppg-template-diagram-core"><span>PEOPLE</span><strong>PULSE</strong><small>GLOBAL LTD</small></div>
      <div className="ppg-template-diagram-nodes" aria-label="People Pulse delivery principles">
        {(s.variant === 'governance' ? ['Permissions', 'Transparency', 'Reporting'] : s.variant === 'sdg' ? ['People', 'Partnerships', 'Progress'] : ['Understand needs', 'Coordinate support', 'Measure outcomes']).map((label, index) => <div className="ppg-template-diagram-node" key={`${label}-${index}`}><span>0{index + 1}</span><strong>{label}</strong></div>)}
      </div>
      {bodyParts.map((part, index) => <p className="ppg-template-diagram-description" key={index}>{text(part)}</p>)}
    </div>}
  </section>
}
