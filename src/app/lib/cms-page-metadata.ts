import type { Metadata } from 'next'
import { getPublishedPage } from '@cms-kit/page-builder/documents'

function localized(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>
    return typeof record.en === 'string' ? record.en.trim() : ''
  }
  return ''
}

/** Metadata follows the same published MySQL Page Builder document as the page body. */
export async function getPpgCmsPageMetadata(slug: string): Promise<Metadata> {
  const page = await getPublishedPage(slug).catch(() => null)
  if (!page || page.status === 'draft' || page.status === 'archived') return {}
  const title = localized(page.title)
  const description = localized(page.metaDescription) || localized(page.subtitle)
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    robots: { index: page.noIndex !== true, follow: page.noFollow !== true },
  }
}
