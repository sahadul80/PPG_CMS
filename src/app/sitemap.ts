import type { MetadataRoute } from 'next'
import { getPublishedPageRoutes, getSiteGlobal } from '@cms-kit/page-builder/documents'
import { getPublishedFeed } from '@cms-kit/site-content'

export const dynamic = 'force-dynamic'

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') {
    try { const parsed = JSON.parse(value); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {} }
    catch { return {} }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function localized(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  const record = asRecord(value)
  return typeof record.en === 'string' ? record.en.trim() : ''
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [global, routes, jobs, news, projects, stories] = await Promise.all([
    getSiteGlobal(),
    getPublishedPageRoutes(),
    getPublishedFeed(['job'], 200, '/careers'),
    getPublishedFeed(['news'], 200, '/news'),
    getPublishedFeed(['project'], 200, '/community'),
    getPublishedFeed(['success-story'], 200, '/community/case-studies'),
  ])
  const identity = asRecord(asRecord(global).siteIdentity)
  const canonical = localized(identity.canonicalUrl)
  if (!canonical) throw new Error('The canonical website URL must be configured in CMS → Site settings before generating the sitemap.')
  const siteUrl = new URL(canonical).origin
  const now = new Date()
  const pages: MetadataRoute.Sitemap = routes
    .filter((route) => !route.noIndex && !route.slug.startsWith('/admin'))
    .map((route) => ({
      url: new URL(route.slug, `${siteUrl}/`).toString(),
      lastModified: route.lastModified ? new Date(route.lastModified) : now,
      changeFrequency: route.slug === '/' ? 'weekly' : 'monthly',
      priority: route.slug === '/' ? 1 : route.slug === '/services' ? 0.9 : 0.7,
    }))

  const detailItems = [...jobs, ...news, ...projects, ...stories]
  const known = new Set(pages.map((item) => item.url))
  for (const item of detailItems) {
    if (!item.href || !item.href.startsWith('/') || item.href.startsWith('//') || known.has(new URL(item.href, `${siteUrl}/`).toString())) continue
    const url = new URL(item.href, `${siteUrl}/`).toString()
    known.add(url)
    pages.push({ url, lastModified: item.date ? new Date(item.date) : now, changeFrequency: 'weekly', priority: item.component === 'job' ? 0.8 : 0.6 })
  }
  return pages
}
