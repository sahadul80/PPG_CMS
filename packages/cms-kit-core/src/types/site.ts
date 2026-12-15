import type { JsonObject, JsonValue } from './json.js'
import type { Bilingual } from './entityType.js'

/** Identity of the website the CMS manages (stored per site, editable in the Settings plugin). */
export type SiteIdentity = {
  name: string
  alternateName: string
  canonicalUrl: string
  title: string
  description: string
  keywords: string[]
  foundingDate: string
  logo: string
  ogImage: string
}

export type ImageRegistry = { logo?: string; [key: string]: JsonValue | undefined }

export type CmsPageIndexEntry = {
  slug: string
  title: Bilingual
  subtitle?: Bilingual
  status: string
  sortOrder: number
  updatedAt?: string
  navigationId?: number
  navigationVisible?: boolean
  navigationLabel?: string
  navigationPath?: string
  navigationLevel?: number
  navigationSortPath?: string
}

/**
 * Site-wide document stored in `site_global_state` (the "global" scope of the page-builder content API).
 * Plugins own their own keys inside it (for example `portfolio` belongs to the portfolio plugin), so the
 * type is deliberately open.
 */
export type PublicGlobal = JsonObject & { siteIdentity?: SiteIdentity }
