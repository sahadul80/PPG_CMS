import { NextResponse } from 'next/server'
import { getPublishedPage, getPublishedPageRoutes } from '@cms-kit/page-builder/documents'

export const dynamic = 'force-dynamic'

function english(value: unknown): string {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const entry = (value as Record<string, unknown>).en
    return typeof entry === 'string' ? entry : ''
  }
  return ''
}

export async function GET(request: Request) {
  try {
    const rootPage = await getPublishedPage('/services/visa-processing')
    const sectionItems = rootPage?.sections.flatMap((section) => section.type === 'cards' ? section.items : []) ?? []
    const routeSlugs = new Set((await getPublishedPageRoutes('/services/visa-processing/')).map((route) => route.slug))
    const categories = sectionItems.flatMap((item) => {
      const href = typeof item.href === 'string' ? item.href : ''
      if (!href.startsWith('/services/visa-processing/')) return []
      const slug = href.replace(/\/+$/, '')
      if (!routeSlugs.has(slug)) return []
      return [{ type: english(item.title), slug: slug.split('/').at(-1) || '', subtypes: [] }]
    })
    const visaType = new URL(request.url).searchParams.get('type')
    if (visaType) {
      const key = visaType.toLowerCase().replace(/\s+/g, '-')
      const category = categories.find((item) => item.slug === key || item.type.toLowerCase().replace(/\s+/g, '-') === key)
      if (!category) return NextResponse.json({ message: 'This visa category is not published in Page Builder.' }, { status: 404 })
      const page = await getPublishedPage(`/services/visa-processing/${category.slug}`)
      return page ? NextResponse.json({ ...category, page }) : NextResponse.json({ message: 'This visa category is not published in Page Builder.' }, { status: 404 })
    }
    return NextResponse.json({ visa_categories: categories })
  } catch {
    return NextResponse.json({ message: 'Visa category information is unavailable from the CMS database.' }, { status: 503 })
  }
}
