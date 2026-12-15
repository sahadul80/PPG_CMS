import type { MetadataRoute } from 'next'
import { getSiteGlobal } from '@cms-kit/page-builder/documents'

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {}
    } catch { return {} }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

export default async function robots(): Promise<MetadataRoute.Robots> {
  let origin = ''
  try {
    const global = asRecord(await getSiteGlobal())
    const identity = asRecord(global.siteIdentity)
    const canonical = typeof identity.canonicalUrl === 'string' ? identity.canonicalUrl.trim() : ''
    if (canonical) origin = new URL(canonical).origin
  } catch {
    // Keep robots available even while CMS settings are being configured.
  }

  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] },
    ...(origin ? { sitemap: new URL('/sitemap.xml', origin).toString(), host: origin } : {}),
  }
}
