import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'

export type TemplateActionKind = 'internal' | 'external' | 'email' | 'phone' | 'anchor'

export function resolveTemplateHref(href?: string, kind?: TemplateActionKind): { href: string; external: boolean } {
  const value = (href || '#contact').trim()
  if (kind === 'email' && !value.startsWith('mailto:')) return { href: `mailto:${value}`, external: false }
  if (kind === 'phone' && !value.startsWith('tel:')) return { href: `tel:${value.replace(/[^+\d]/g, '')}`, external: false }
  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) return { href: value, external: /^https?:\/\//i.test(value) }
  if (value.startsWith('/') && !value.startsWith('//')) return { href: value, external: false }
  if (value.startsWith('#')) return { href: value, external: false }
  return { href: '#contact', external: false }
}

export function PpgTemplateContainer({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <div className={`ppg-template-container ${className}`.trim()} style={style}>{children}</div>
}

export function PpgTemplateEyebrow({ children, className = '', light = false }: { children?: ReactNode; className?: string; light?: boolean }) {
  if (!children) return null
  return <p className={`ppg-template-eyebrow${light ? ' is-light' : ''} ${className}`.trim()}><span aria-hidden="true" />{children}</p>
}

export function PpgTemplateSectionHeading({
  eyebrow,
  title,
  description,
  className = '',
  light = false,
  id,
  eyebrowStyle,
  titleStyle,
  descriptionStyle,
}: {
  eyebrow?: ReactNode
  title?: ReactNode
  description?: ReactNode
  className?: string
  light?: boolean
  id?: string
  eyebrowStyle?: CSSProperties
  titleStyle?: CSSProperties
  descriptionStyle?: CSSProperties
}) {
  return (
    <header id={id} className={`ppg-template-section-heading${light ? ' is-light' : ''} ${className}`.trim()}>
      <div>
        {eyebrow ? <div style={eyebrowStyle}><PpgTemplateEyebrow light={light}>{eyebrow}</PpgTemplateEyebrow></div> : null}
        {title ? <h2 style={titleStyle}>{title}</h2> : null}
      </div>
      {description ? <p style={descriptionStyle}>{description}</p> : null}
    </header>
  )
}

export function PpgTemplateAction({
  href,
  kind,
  children,
  variant = 'primary',
  className = '',
  ariaLabel,
  target,
  onClick,
}: {
  href?: string
  kind?: TemplateActionKind
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost' | 'light'
  className?: string
  ariaLabel?: string
  target?: '_blank' | '_self'
  onClick?: () => void
}) {
  const resolved = resolveTemplateHref(href, kind)
  const classes = `ppg-template-action ppg-template-action-${variant} ${className}`.trim()
  const content = <>{children}<span aria-hidden="true">↗</span></>
  const opensNewTab = resolved.external || target === '_blank'
  if (resolved.href.startsWith('#') || resolved.href.startsWith('mailto:') || resolved.href.startsWith('tel:') || opensNewTab) {
    return <a className={classes} href={resolved.href} aria-label={ariaLabel} onClick={onClick} target={opensNewTab ? '_blank' : undefined} rel={opensNewTab ? 'noopener noreferrer' : undefined}>{content}</a>
  }
  return <Link className={classes} href={resolved.href} aria-label={ariaLabel} onClick={onClick}>{content}</Link>
}

export function PpgTemplateCard({ children, className = '', as: Element = 'article', style, linked }: { children: ReactNode; className?: string; as?: 'article' | 'div' | 'li'; style?: CSSProperties; linked?: boolean }) {
  return <Element className={`ppg-template-card ${className}`.trim()} style={style} data-linked={linked ? 'true' : undefined}>{children}</Element>
}

export function PpgTemplateIcon({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`ppg-template-icon ${className}`.trim()} aria-hidden="true">{children}</span>
}

export function PpgTemplateSection({ children, id, className = '', tone = 'light' }: { children: ReactNode; id?: string; className?: string; tone?: 'light' | 'paper' | 'dark' | 'accent' }) {
  return <section id={id} className={`ppg-template-section ppg-template-section-${tone} ${className}`.trim()}>{children}</section>
}
