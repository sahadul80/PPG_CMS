import type { CSSProperties } from 'react'
import type { SectionDesign } from '@cms-kit/core/types/entityType'

/** Convert persisted section design settings into safe inline CSS values. */
export function sectionDesignStyle(design?: SectionDesign): CSSProperties {
  if (!design) return {}
  const style: CSSProperties & Record<string, string | number | undefined> = {}
  const colour = (value?: string) => value && /^#[0-9a-f]{6}$/i.test(value) ? value : undefined
  const widthPreset: Partial<Record<NonNullable<SectionDesign['width']>, number>> = { narrow: 760, standard: 1120, wide: 1400 }
  const maxWidth = design.maxWidth ?? (design.width ? widthPreset[design.width] : undefined)
  if (design.width === 'full') { style.width = '100%'; style.maxWidth = 'none' }
  else if (maxWidth) { style.width = '100%'; style.maxWidth = `${Math.max(320, Math.min(2400, maxWidth))}px`; style.marginInline = 'auto' }
  if (Number.isFinite(design.minHeight)) style.minHeight = `${Math.max(0, Math.min(1600, Number(design.minHeight)))}px`
  if (Number.isFinite(design.paddingTop)) style.paddingTop = `${Math.max(0, Math.min(400, Number(design.paddingTop)))}px`
  if (Number.isFinite(design.paddingBottom)) style.paddingBottom = `${Math.max(0, Math.min(400, Number(design.paddingBottom)))}px`
  if (Number.isFinite(design.paddingInline)) { style.paddingLeft = `${Math.max(0, Math.min(400, Number(design.paddingInline)))}px`; style.paddingRight = style.paddingLeft }
  if (Number.isFinite(design.marginTop)) style.marginTop = `${Math.max(0, Math.min(400, Number(design.marginTop)))}px`
  if (Number.isFinite(design.marginBottom)) style.marginBottom = `${Math.max(0, Math.min(400, Number(design.marginBottom)))}px`
  if (Number.isFinite(design.gap)) { style.gap = `${Math.max(0, Math.min(200, Number(design.gap)))}px`; style['--ppg-section-gap'] = `${Math.max(0, Math.min(200, Number(design.gap)))}px` }
  if (design.textAlign) style.textAlign = design.textAlign
  const lightBackground = colour(design.backgroundColor)
  const darkBackground = colour(design.backgroundColorDark)
  const lightText = colour(design.textColor)
  const darkText = colour(design.textColorDark)
  if (lightBackground) style['--ppg-section-background-light'] = lightBackground
  if (darkBackground) style['--ppg-section-background-dark'] = darkBackground
  if (lightText) style['--ppg-section-text-light'] = lightText
  if (darkText) style['--ppg-section-text-dark'] = darkText
  const border = colour(design.borderColor)
  if (border) style.borderColor = border
  if (Number.isFinite(design.borderWidth)) { style.borderWidth = `${Math.max(0, Math.min(12, Number(design.borderWidth)))}px`; if (Number(design.borderWidth) > 0) style.borderStyle = 'solid' }
  if (Number.isFinite(design.borderRadius)) style.borderRadius = `${Math.max(0, Math.min(64, Number(design.borderRadius)))}px`
  if (design.shadow && design.shadow !== 'none') style.boxShadow = design.shadow === 'soft' ? '0 6px 20px rgba(20,40,55,.08)' : design.shadow === 'medium' ? '0 12px 32px rgba(20,40,55,.13)' : '0 20px 52px rgba(20,40,55,.19)'
  else if (design.shadow === 'none') style.boxShadow = 'none'
  if (design.overflow) style.overflow = design.overflow
  // Theme-specific CSS applies the configured foreground/background only in
  // the theme where a value exists. Avoid inline transparent/inherit fallbacks
  // which would erase a section's template colours in the other theme.
  if (Number.isFinite(design.animationDuration)) style.animationDuration = `${Math.max(100, Math.min(3000, Number(design.animationDuration)))}ms`
  if (Number.isFinite(design.animationDelay)) style.animationDelay = `${Math.max(0, Math.min(2000, Number(design.animationDelay)))}ms`
  // Mobile-only overrides are stored as custom properties so the responsive
  // stylesheet can supersede desktop inline dimensions without !important hacks
  // in the CMS or separate per-device copies of a section.
  if (design.mobileWidth) style['--ppg-section-mobile-width'] = design.mobileWidth === 'full' ? '100%' : 'min(100%, 720px)'
  if (Number.isFinite(design.mobileMaxWidth)) style['--ppg-section-mobile-max-width'] = `${Math.max(280, Math.min(960, Number(design.mobileMaxWidth)))}px`
  if (Number.isFinite(design.mobileMinHeight)) style['--ppg-section-mobile-min-height'] = `${Math.max(0, Math.min(1000, Number(design.mobileMinHeight)))}px`
  if (Number.isFinite(design.mobilePaddingTop)) style['--ppg-section-mobile-padding-top'] = `${Math.max(0, Math.min(240, Number(design.mobilePaddingTop)))}px`
  if (Number.isFinite(design.mobilePaddingBottom)) style['--ppg-section-mobile-padding-bottom'] = `${Math.max(0, Math.min(240, Number(design.mobilePaddingBottom)))}px`
  if (Number.isFinite(design.mobilePaddingInline)) style['--ppg-section-mobile-padding-inline'] = `${Math.max(0, Math.min(64, Number(design.mobilePaddingInline)))}px`
  if (Number.isFinite(design.mobileMarginTop)) style['--ppg-section-mobile-margin-top'] = `${Math.max(0, Math.min(240, Number(design.mobileMarginTop)))}px`
  if (Number.isFinite(design.mobileMarginBottom)) style['--ppg-section-mobile-margin-bottom'] = `${Math.max(0, Math.min(240, Number(design.mobileMarginBottom)))}px`
  if (Number.isFinite(design.mobileGap)) style['--ppg-section-mobile-gap'] = `${Math.max(0, Math.min(120, Number(design.mobileGap)))}px`
  if (design.mobileTextAlign) style['--ppg-section-mobile-text-align'] = design.mobileTextAlign
  if (design.mobileColumns) style['--ppg-section-mobile-columns'] = String(design.mobileColumns === 2 ? 2 : 1)
  return style
}
