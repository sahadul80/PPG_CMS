import type { CSSProperties } from 'react'
import type { Bilingual, CmsTypography } from '@cms-kit/core/types/entityType'

/** Shared helpers for Page Builder renderers (page + section view). One copy only. */

export type Copy = string | Bilingual | undefined | null

export const text = (value: Copy, fallback = ''): string => typeof value === 'string' ? value : value?.en || fallback

export const safeHref = (href?: string) =>
  href && (/^(https?:\/\/|mailto:|tel:)/i.test(href) || (href.startsWith('/') && !href.startsWith('//')) || href.startsWith('#')) ? href : '#'

const FONT_STACKS: Record<NonNullable<CmsTypography['fontFamily']>, string> = {
  inherit: 'inherit',
  system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  arial: 'Arial, Helvetica, sans-serif',
  georgia: 'Georgia, serif',
  times: '"Times New Roman", Times, serif',
  inter: 'Inter, system-ui, sans-serif',
  roboto: 'Roboto, Arial, sans-serif',
}

export function typographyStyle(value?: CmsTypography): CSSProperties {
  if (!value) return {}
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

/** URL-safe, lower-case id for in-page anchors. */
export const slugify = (value: string) =>
  value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)

/** Normalised comparison so "Our  Services" and "our services." count as the same copy. */
export const sameCopy = (a?: string, b?: string) => {
  const norm = (value?: string) => (value || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  return Boolean(norm(a)) && norm(a) === norm(b)
}

export type Crumb = { label: string; href?: string }

const titleCase = (segment: string) => decodeURIComponent(segment).replace(/[-_]+/g, ' ').replace(/\b\p{L}/gu, (c) => c.toUpperCase())

/** Home › Parent › Current, derived from the route so it works for every CMS slug. */
export function buildCrumbs(slug: string, currentTitle: string): Crumb[] {
  const parts = slug.split('/').filter(Boolean)
  const crumbs: Crumb[] = [{ label: 'Home', href: '/' }]
  parts.slice(0, -1).forEach((part, index) => {
    crumbs.push({ label: titleCase(part), href: `/${parts.slice(0, index + 1).join('/')}` })
  })
  crumbs.push({ label: currentTitle || titleCase(parts.at(-1) || '') })
  return crumbs
}
