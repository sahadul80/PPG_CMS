import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPublishedPage } from '@cms-kit/page-builder/documents'
import { getPublishedContentDetailPage } from '@cms-kit/site-content'
import PpgCmsPage from '../components/ppg-cms-page'
import { PpgPageShell } from '../components/ppg-page-shell'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ slug: string[] }> }
const routePath = (slug: string[]) => `/${slug.map((part) => decodeURIComponent(part)).join('/')}`

export async function generateMetadata({ params }: RouteParams): Promise<Metadata> {
  const { slug } = await params
  const path = routePath(slug)
  const detail = await getPublishedContentDetailPage(path)
  const page = detail.handled ? detail.page : await getPublishedPage(path)
  if (!page) return {}
  return {
    title: page.title?.en || 'People Pulse Global',
    description: page.metaDescription?.en || page.subtitle?.en || undefined,
    robots: { index: page.noIndex !== true, follow: page.noFollow !== true },
  }
}

export default async function CmsPublishedPage({ params }: RouteParams) {
  const { slug } = await params
  const path = routePath(slug)
  const detail = await getPublishedContentDetailPage(path)
  const page = detail.handled ? detail.page : await getPublishedPage(path)
  if (!page || page.status === 'draft' || page.status === 'archived') notFound()
  return <PpgPageShell><PpgCmsPage page={page} /></PpgPageShell>
}
