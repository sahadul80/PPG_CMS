import Link from 'next/link'
import { ArrowRight, BookOpen, BriefcaseBusiness, Building2, Check, Coins, Droplets, Heart, Home, Leaf, MapPin, Megaphone, Play, Scale, ShieldCheck, Sun, Users } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import type { ContentCollectionConfig, PageSection, Bilingual, CmsTypography, SectionButtonConfig } from '@cms-kit/core/types/entityType'
import { sectionDesignStyle } from '../lib/ppg-section-design'
import type { FeedItem } from '@cms-kit/core/content/components'
import PpgContactForm from './ppg-contact-form'
import { normalizeMediaSrc } from '@cms-kit/core/mediaUrl'

const text = (value: string | Bilingual | undefined | null, fallback = ''): string => typeof value === 'string' ? value : value?.en || fallback
const safeHref = (href?: string) => href && (/^(https?:\/\/|mailto:|tel:)/i.test(href) || (href.startsWith('/') && !href.startsWith('//')) || href.startsWith('#')) ? href : '#'
const mediaSrc = (value?: string | null) => normalizeMediaSrc(value)

function typographyStyle(value?: CmsTypography): CSSProperties {
  if (!value) return {}
  const FONT_STACKS: Record<NonNullable<CmsTypography['fontFamily']>, string> = {
    inherit: 'inherit', system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    arial: 'Arial, Helvetica, sans-serif', georgia: 'Georgia, serif', times: '"Times New Roman", Times, serif',
    inter: 'Inter, system-ui, sans-serif', roboto: 'Roboto, Arial, sans-serif',
  }
  const style = {} as CSSProperties & {
    '--ppg-page-typography-color-light'?: string
    '--ppg-page-typography-color-dark'?: string
  }
  if (value.fontFamily && FONT_STACKS[value.fontFamily]) style.fontFamily = FONT_STACKS[value.fontFamily]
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

type ActionVariant = NonNullable<SectionButtonConfig['primaryVariant']>
function actionVariantClass(variant?: ActionVariant, fallback: 'ppg-button-primary' | 'ppg-button-secondary' = 'ppg-button-primary') {
  const classes: Record<ActionVariant, string> = {
    primary: 'ppg-button-primary', accent: 'ppg-button-accent', ghost: 'ppg-button-ghost',
    outline: 'ppg-button-outline', 'outline-light': 'ppg-button-outline-light',
  }
  return variant ? classes[variant] : fallback
}
function ActionLink({ href, children, variant, action, fallback = 'ppg-button-primary' }: { href?: string; children: ReactNode; variant?: ActionVariant; action?: SectionButtonConfig['action']; fallback?: 'ppg-button-primary' | 'ppg-button-secondary' }) {
  const target = safeHref(href)
  const className = `ppg-button ${actionVariantClass(variant, fallback)}`
  const external = action === 'external' || /^https?:\/\//i.test(target)
  return external
    ? <a href={target} target="_blank" rel="noreferrer" className={className}>{children}</a>
    : <Link href={target} className={className}>{children}</Link>
}

const CARD_ICONS = {
  heart: Heart, leaf: Leaf, book: BookOpen, scale: Scale, users: Users, sun: Sun,
  droplets: Droplets, briefcase: BriefcaseBusiness, coins: Coins, building: Building2,
  megaphone: Megaphone, shield: ShieldCheck, check: Check, home: Home,
  'map-pin': MapPin, play: Play, arrow: ArrowRight,
} as const
function CmsItemIcon({ name }: { name?: string }) {
  const Icon = name && Object.prototype.hasOwnProperty.call(CARD_ICONS, name) ? CARD_ICONS[name as keyof typeof CARD_ICONS] : null
  return Icon ? <span className="ppg-cms-card-icon" aria-hidden="true"><Icon size={22} strokeWidth={1.7} /></span> : null
}
function responsiveGridStyle(columns = 3, mobileColumns = 1): CSSProperties {
  return {
    gridTemplateColumns: `repeat(${Math.max(1, Math.min(4, Number(columns) || 3))}, minmax(0, 1fr))`,
    '--ppg-cms-mobile-columns': String(mobileColumns === 2 ? 2 : 1),
  } as CSSProperties
}

export type ResolvedPageSection = PageSection & { resolvedFeedItems?: FeedItem[] }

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
  return <div className={`ppg-cms-collection-feed ppg-cms-collection-feed-${layout}`} data-layout={layout} data-mobile-layout={config.mobileLayout || 'auto'} style={feedStyle}>
    {items.length === 0 && <p className="ppg-cms-empty-state">No published records are selected for this section yet.</p>}
    {items.map((item) => <article className="ppg-cms-card ppg-cms-collection-card" key={`${item.component}-${item.id}`} style={cardStyle}>
      {item.image ? <img src={mediaSrc(item.image)} alt={text(item.title, item.slug)} loading="lazy" /> : <div className="ppg-cms-collection-image-placeholder" aria-hidden="true">{item.component.replace('-', ' ')}</div>}
      {item.category?.en && <span className="ppg-cms-tag">{item.category.en}</span>}
      {item.metricValue && <strong className="ppg-cms-collection-metric">{item.metricValue}</strong>}
      <h3>{text(item.title, item.slug)}</h3>
      {text(item.summary) && <p>{text(item.summary)}</p>}
      {(item.location?.en || item.employmentType || item.vacancies || item.salary || item.projectStatus || item.metadata?.length) && <ul className="ppg-cms-collection-meta">
        {item.location?.en && <li>{item.location.en}</li>}
        {item.employmentType && <li>{item.employmentType}</li>}
        {item.vacancies && <li>{item.vacancies} {Number(item.vacancies) === 1 ? 'vacancy' : 'vacancies'}</li>}
        {item.salary && <li>{item.salary}</li>}
        {item.projectStatus && <li>{item.projectStatus}</li>}
        {item.metadata?.map((entry) => <li key={`${entry.label}-${entry.value}`}><strong>{entry.label}:</strong> {entry.value}</li>)}
      </ul>}
      {(item.deadline || item.date) && <small className="ppg-cms-collection-date">{item.deadline ? `Apply by ${item.deadline}` : item.date}</small>}
      <div className="flex flex-wrap items-center gap-2">
        {item.href && <ActionLink href={item.href}>Explore</ActionLink>}
        {item.attachment && <a className="ppg-button ppg-button-secondary" href={safeHref(item.attachment)} target="_blank" rel="noreferrer">Open attachment</a>}
      </div>
    </article>)}
  </div>
}

export default function PpgCmsSectionView({ section, pageTypography, pageSlug, contactInterests, showContactMap }: { section: ResolvedPageSection; pageTypography?: CmsTypography; pageSlug: string; contactInterests: string[]; showContactMap: boolean }) {
  if (section.visible === false) return null
  const raw = section as PageSection & Record<string, any>
  const items: any[] = Array.isArray(raw.items) ? raw.items : []
  const headers: any[] = Array.isArray(raw.headers) ? raw.headers : []
  const rows: any[][] = Array.isArray(raw.rows) ? raw.rows : []
  const phones: string[] = Array.isArray(raw.phones) ? raw.phones : []
  const emails: string[] = Array.isArray(raw.emails) ? raw.emails : []
  const locations: any[] = Array.isArray(raw.locations) ? raw.locations : []
  const bodyParts: any[] = Array.isArray(raw.body) ? raw.body : raw.body ? [raw.body] : []
  const heading = text('heading' in section ? section.heading : undefined)
  const eyebrow = text('eyebrow' in section ? section.eyebrow : undefined)
  const intro = text('introBody' in section ? section.introBody : undefined)
  const collectionConfig = section.contentCollection
  const hasExplicitSelection = Array.isArray(collectionConfig?.selectedRecordIds)
  // contentFeed sections are live by default unless the editor explicitly turns
  // the feed off. Other section types require an enabled collection setting.
  const collectionEnabled = section.type === 'contentFeed'
    ? collectionConfig?.enabled !== false
    : collectionConfig?.enabled === true
  // If the feed is empty but the editor has authored manual cards, keep those
  // cards visible. An explicit record selection (including []) remains authoritative.
  const liveCollection = collectionEnabled
    && Array.isArray(section.resolvedFeedItems)
    && (section.resolvedFeedItems.length > 0 || hasExplicitSelection || items.length === 0)
  const collectionDisplayConfig: ContentCollectionConfig = {
    enabled: true,
    component: collectionConfig?.component || (raw.components?.[0] as ContentCollectionConfig['component'] | undefined) || 'service',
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
  return <section className={sectionClass} data-section-id={section.sectionId || undefined} data-section-design={design ? 'custom' : undefined} data-hide-mobile={design?.hideOnMobile ? 'true' : undefined} data-hide-desktop={design?.hideOnDesktop ? 'true' : undefined} style={sectionStyle}>
    {!isHomeHero && eyebrow && <p className="ppg-cms-eyebrow" style={eyebrowStyle}>{eyebrow}</p>}
    {!isHomeHero && heading && <h2 style={headingStyle}>{heading}</h2>}
    {intro && <p className="ppg-cms-intro" style={bodyStyle}>{intro}</p>}
    {liveCollection && <DatabaseCollection items={section.resolvedFeedItems || []} config={collectionDisplayConfig} />}
    {!liveCollection && section.type === 'richText' && <div className={`ppg-cms-richtext${section.reverse ? ' ppg-cms-richtext-reverse' : ''}`}><div className="ppg-cms-richtext-copy" style={bodyStyle}>{bodyParts.map((paragraph, index) => <p key={index}>{text(paragraph)}</p>)}</div>{section.image?.src && <img src={mediaSrc(section.image.src)} alt={text(section.image.alt)} loading="lazy" />}</div>}
    {!liveCollection && section.type === 'stats' && (items.length ? <div className="ppg-cms-grid ppg-cms-stats">{items.map((item, index) => <article key={index}>{item.image?.src ? <img className="ppg-cms-stat-image" src={mediaSrc(item.image.src)} alt={text(item.image.alt, text(item.label))} loading="lazy" /> : <CmsItemIcon name={item.icon} />}<strong>{item.value}</strong><h3>{text(item.label)}</h3>{item.note && <p style={bodyStyle}>{text(item.note)}</p>}</article>)}</div> : <p className="ppg-cms-empty-state">No statistics have been added to this section yet.</p>)}
    {!liveCollection && section.type === 'cards' && (items.length ? <div className={`ppg-cms-grid ppg-cms-cards-${section.variant || 'default'}`} data-mobile-layout={section.mobileLayout || 'auto'} style={responsiveGridStyle(section.columns || 3, section.mobileColumns || 1)}>{items.map((item, index) => <article className="ppg-cms-card" key={index}>{item.image?.src && <img src={mediaSrc(item.image.src)} alt={text(item.image.alt)} loading="lazy" />}<CmsItemIcon name={item.icon} />{item.tag && <span className="ppg-cms-tag">{text(item.tag)}</span>}<h3 style={item.titleTypography ? typographyStyle(item.titleTypography) : headingStyle}>{text(item.title)}</h3>{item.body && <p style={item.bodyTypography ? typographyStyle(item.bodyTypography) : bodyStyle}>{text(item.body)}</p>}{Array.isArray(item.chips) && item.chips.length > 0 && <ul className="ppg-cms-card-chips">{item.chips.map((chip: string | Bilingual, chipIndex: number) => <li key={chipIndex}>{text(chip)}</li>)}</ul>}{item.href && <ActionLink href={item.href}>Explore</ActionLink>}</article>)}</div> : <p className="ppg-cms-empty-state">No cards have been added to this section yet.</p>)}
    {!liveCollection && section.type === 'gallery' && (items.length ? <div className="ppg-cms-grid ppg-cms-gallery-grid" data-mobile-layout={section.mobileLayout || 'auto'} style={responsiveGridStyle(section.columns || 3, section.mobileColumns || 1)}>{items.map((item, index) => <figure className="ppg-cms-card" key={index}><img src={mediaSrc(item.src)} alt={text(item.alt)} loading="lazy" />{item.caption && <figcaption>{text(item.caption)}</figcaption>}</figure>)}</div> : <p className="ppg-cms-empty-state">No gallery images have been added to this section yet.</p>)}
    {!liveCollection && section.type === 'timeline' && (items.length ? <ol className={`ppg-cms-timeline${section.variant === 'journey' ? ' ppg-cms-timeline-journey' : ''}`}>{items.map((item, index) => <li key={index}><strong>{item.year}</strong><h3 style={headingStyle}>{text(item.title)}</h3><p style={bodyStyle}>{text(item.body)}</p>{item.details?.map((detail: string | Bilingual, detailIndex: number) => <p key={detailIndex} style={bodyStyle}>{text(detail)}</p>)}</li>)}</ol> : <p className="ppg-cms-empty-state">No timeline milestones have been added to this section yet.</p>)}
    {!liveCollection && section.type === 'table' && (headers.length && rows.length ? <div className="ppg-cms-table-wrap"><table className="ppg-cms-table"><thead><tr>{headers.map((header, index) => <th key={index}>{text(header)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{text(cell)}</td>)}</tr>)}</tbody></table></div> : <p className="ppg-cms-empty-state">No table columns and rows have been added to this section yet.</p>)}
    {!liveCollection && section.type === 'video' && (section.embedUrl || section.sourceUrl || section.poster || section.body ? <div className="ppg-cms-video">{bodyParts.length > 0 && <p style={bodyStyle}>{bodyParts.map((part) => text(part)).join(' ')}</p>}{section.embedUrl ? <>{section.poster && <img className="ppg-cms-video-poster" src={mediaSrc(section.poster)} alt={heading || 'Video preview'} loading="lazy" />}<iframe src={safeHref(section.embedUrl)} title={heading || 'People Pulse Global video'} loading="lazy" allowFullScreen /></> : <a href={safeHref(section.sourceUrl || section.poster)} target="_blank" rel="noreferrer">{section.poster && <img className="ppg-cms-video-poster" src={mediaSrc(section.poster)} alt={heading || 'Video preview'} loading="lazy" />}View video</a>}</div> : <p className="ppg-cms-empty-state">Add a video embed URL or source link to display this section.</p>)}
    {!liveCollection && section.type === 'cta' && <div className="ppg-cms-cta"><p style={bodyStyle}>{text(section.body)}</p><div>{(() => {
      const config: Partial<SectionButtonConfig> = section.buttonConfig || {}
      const visible = config.visible !== false
      const mode = config.mode || (section.secondary ? 'both' : 'primary')
      const primaryLabel = text(config.label, text(section.primary?.label, 'Learn more'))
      const primaryHref = safeHref(config.href || section.primary?.href)
      const secondaryLabel = text(config.secondaryLabel, text(section.secondary?.label, 'More information'))
      const secondaryHref = safeHref(config.secondaryHref || section.secondary?.href)
      return <>{visible && mode !== 'secondary' && <ActionLink href={primaryHref} variant={config.primaryVariant} action={config.action}>{primaryLabel}</ActionLink>}{visible && (mode === 'secondary' || mode === 'both') && (section.secondary || config.secondaryHref || config.secondaryLabel) && <ActionLink href={mode === 'secondary' ? safeHref(config.secondaryHref || section.secondary?.href || config.href) : secondaryHref} variant={config.secondaryVariant} action={config.secondaryAction} fallback="ppg-button-secondary">{secondaryLabel}</ActionLink>}</>
    })()}</div></div>}
    {!liveCollection && section.type === 'noticeList' && (items.length ? <div className="ppg-cms-list">{items.map((item, index) => <article key={index}><time>{item.date}</time><h3>{text(item.title)}</h3>{item.body && <p style={bodyStyle}>{text(item.body)}</p>}{item.href && <ActionLink href={item.href}>Read more</ActionLink>}</article>)}</div> : <p className="ppg-cms-empty-state">No notices have been added to this section yet.</p>)}
    {!liveCollection && section.type === 'carousel' && (items.length ? (isHomeHero
      ? <div className="ppg-cms-home-hero-slides">{items.map((item, index) => <article className="ppg-cms-home-hero-slide" key={`${section.sectionId || 'hero'}-${index}`}>{item.image?.src && <img src={mediaSrc(item.image.src)} alt={text(item.image.alt)} loading={index === 0 ? 'eager' : 'lazy'} /> }<div className="ppg-cms-home-hero-slide-copy">{item.tag && <span className="ppg-cms-tag">{text(item.tag)}</span>}<h2 style={item.titleTypography ? typographyStyle(item.titleTypography) : headingStyle}>{text(item.title)}</h2>{item.body && <p style={item.bodyTypography ? typographyStyle(item.bodyTypography) : bodyStyle}>{text(item.body)}</p>}{item.href && <ActionLink href={item.href}>Explore</ActionLink>}</div></article>)}</div>
      : <div className={`ppg-cms-carousel-track ppg-cms-carousel-track-${section.presentation || 'collection'}`} data-mobile-layout={section.mobileLayout || 'auto'} style={responsiveGridStyle(section.contentCollection?.columns || 3, section.contentCollection?.mobileColumns || 1)}>{items.map((item, index) => <article className="ppg-cms-card ppg-cms-carousel-card" key={index}>{item.image?.src && <img src={mediaSrc(item.image.src)} alt={text(item.image.alt)} loading="lazy" />}{item.tag && <span className="ppg-cms-tag">{text(item.tag)}</span>}<h3 style={item.titleTypography ? typographyStyle(item.titleTypography) : headingStyle}>{text(item.title)}</h3>{item.body && <p style={item.bodyTypography ? typographyStyle(item.bodyTypography) : bodyStyle}>{text(item.body)}</p>}{item.href && <ActionLink href={item.href}>Explore</ActionLink>}</article>)}</div>) : <p className="ppg-cms-empty-state">No carousel items have been added to this section yet.</p>)}
    {!liveCollection && section.type === 'contentFeed' && (items.length ? <div className="ppg-cms-grid">{items.map((item) => <article className="ppg-cms-card" key={`${item.component}-${item.id}`}>{item.image && <img src={mediaSrc(item.image)} alt="" loading="lazy" />}<h3>{text(item.title)}</h3><p style={bodyStyle}>{text(item.summary)}</p>{item.href && <ActionLink href={item.href}>Read more</ActionLink>}</article>)}</div> : <p className="ppg-cms-empty-state">No published content is available for this section yet.</p>)}
    {!liveCollection && section.type === 'reports' && (items.length ? <div className="ppg-cms-list">{items.map((item, index) => <article key={index}><h3>{text(item.title)}</h3>{item.description && <p style={bodyStyle}>{text(item.description)}</p>}{item.publishedAt && <time>{item.publishedAt}</time>}{item.file && <a href={safeHref(item.file)} target="_blank" rel="noreferrer">Open report</a>}</article>)}</div> : <p className="ppg-cms-empty-state">No reports have been added to this section yet.</p>)}
    {!liveCollection && section.type === 'contact' && <div className="ppg-cms-contact">
      {text(section.address) && <p style={bodyStyle}>{text(section.address)}</p>}
      {phones.map((phone) => <p key={phone}><a href={`tel:${phone}`}>{phone}</a></p>)}
      {emails.map((email) => <p key={email}><a href={`mailto:${email}`}>{email}</a></p>)}
      {locations.length ? <div className="ppg-cms-grid ppg-cms-location-cards">{locations.map((location, index) => <article className="ppg-cms-card" key={`${text(location.name, `location-${index}`)}-${index}`}><h3>{text(location.name)}</h3><p>{text(location.address)}</p>{location.phone && <p><a href={`tel:${location.phone}`}>{location.phone}</a></p>}{location.email && <p><a href={`mailto:${location.email}`}>{location.email}</a></p>}{location.mapQuery && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.mapQuery)}`} target="_blank" rel="noreferrer">Get directions</a>}</article>)}</div> : null}
      {showContactMap && locations.some((location) => location.mapQuery) && <div className="ppg-cms-location-map"><iframe className="ppg-cms-location-map-frame" title="People Pulse Global location map" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(locations.find((location) => location.mapQuery)?.mapQuery || '')}&output=embed`} referrerPolicy="no-referrer-when-downgrade" /></div>}
      {pageSlug === '/contact' && <div className="ppg-cms-contact-form-section" id="contact-form"><PpgContactForm interests={contactInterests} /></div>}
      {!text(section.address) && !phones.length && !emails.length && !locations.length && pageSlug !== '/contact' && <p className="ppg-cms-empty-state">No contact details have been added to this section yet.</p>}
    </div>}
    {!liveCollection && section.type === 'donation' && <div className="ppg-template-donation-panel">
      <span className="ppg-template-donation-icon"><Heart size={25} aria-hidden="true" /></span>
      <div className="ppg-template-donation-copy"><span className="ppg-template-eyebrow">COMMUNITY SUPPORT</span><h3>{heading || 'Support a meaningful initiative'}</h3>{bodyParts.map((part, index) => <p key={index}>{text(part)}</p>)}</div>
      <div className="ppg-template-donation-action">{(() => {
        const config: Partial<SectionButtonConfig> = section.buttonConfig || {}
        const visible = config.visible !== false
        if (!visible) return null
        const target = safeHref(config.href || '/contact')
        return <ActionLink href={target} variant={config.primaryVariant} action={config.action}>{text(config.label, 'Contact our team')}</ActionLink>
      })()}</div>
    </div>}
    {!liveCollection && section.type === 'diagram' && <div className={`ppg-template-diagram ppg-template-diagram-${section.variant || 'impact'}`}>
      <div className="ppg-template-diagram-core"><span>PEOPLE</span><strong>PULSE</strong><small>GLOBAL LTD</small></div>
      <div className="ppg-template-diagram-nodes" aria-label="People Pulse delivery principles">
        {(section.variant === 'governance' ? ['Permissions', 'Transparency', 'Reporting'] : section.variant === 'sdg' ? ['People', 'Partnerships', 'Progress'] : ['Understand needs', 'Coordinate support', 'Measure outcomes']).map((label, index) => <div className="ppg-template-diagram-node" key={`${label}-${index}`}><span>0{index + 1}</span><strong>{label}</strong></div>)}
      </div>
      {bodyParts.map((part, index) => <p className="ppg-template-diagram-description" key={index}>{text(part)}</p>)}
    </div>}
  </section>
}


