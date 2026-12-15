import type { Metadata } from 'next'
import Link from 'next/link'
import { getPublishedPage } from '@cms-kit/page-builder/documents'
import { PpgPageShell } from './components/ppg-page-shell'

export const dynamic = 'force-dynamic'

function localized(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const english = (value as Record<string, unknown>).en
    return typeof english === 'string' ? english.trim() : ''
  }
  return ''
}

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage('/').catch(() => null)
  if (!page || page.status === 'draft' || page.status === 'archived') return {}
  const title = localized(page.title)
  const description = localized(page.metaDescription) || localized(page.subtitle)
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    robots: { index: page.noIndex !== true, follow: page.noFollow !== true },
  }
}

/**
 * The homepage is rendered only from the canonical MySQL Page Builder document.
 * There is deliberately no parallel JSX homepage: every visible section is a
 * Page Builder section and every collection section resolves its records from MySQL.
 */
export default async function Home() {
  let page
  try {
    page = await getPublishedPage('/')
  } catch {
    return <PpgPageShell>
      <main className="ppg-template-homepage-unpublished" data-state="cms-unavailable">
        <div className="ppg-template-homepage-unpublished-panel">
          <p className="ppg-template-eyebrow"><span aria-hidden="true" /> PEOPLE PULSE GLOBAL LTD</p>
          <h1>Website content is temporarily unavailable.</h1>
          <p>The public website reads its pages and content from the MySQL CMS. Check the database connection and run the CMS migration/seed before publishing the site.</p>
          <Link className="ppg-template-action ppg-template-action-primary" href="/admin">Open CMS <span aria-hidden="true">↗</span></Link>
        </div>
      </main>
    </PpgPageShell>
  }
  if (!page) {
    return <PpgPageShell>
      <main className="ppg-template-homepage-unpublished">
        <div className="ppg-template-homepage-unpublished-panel">
          <p className="ppg-template-eyebrow"><span aria-hidden="true" /> PEOPLE PULSE GLOBAL LTD</p>
          <h1>Your homepage is not published yet.</h1>
          <p>The public website is connected to the MySQL Page Builder. Run the CMS seed/migration, then publish the homepage from the CMS. No sample or fallback website content is being displayed.</p>
          <Link className="ppg-template-action ppg-template-action-primary" href="/admin">Open CMS <span aria-hidden="true">↗</span></Link>
        </div>
      </main>
    </PpgPageShell>
  }
  const visibleSections = Array.isArray(page.sections) ? page.sections.filter((section) => section.visible !== false) : []
  if (visibleSections.length === 0) {
    return <PpgPageShell>
      <main className="ppg-template-homepage-unpublished" data-state="empty-homepage">
        <div className="ppg-template-homepage-unpublished-panel">
          <p className="ppg-template-eyebrow"><span aria-hidden="true" /> PEOPLE PULSE GLOBAL LTD</p>
          <h1>Your homepage has no visible sections.</h1>
          <p>The homepage document exists in MySQL, but it does not contain any published sections. Run the latest CMS seed to restore the template sections, or enable sections in Website Pages.</p>
          <Link className="ppg-template-action ppg-template-action-primary" href="/admin">Open CMS <span aria-hidden="true">↗</span></Link>
        </div>
      </main>
    </PpgPageShell>
  }
  return <PpgPageShell slug="/" page={page}>{null}</PpgPageShell>
}
