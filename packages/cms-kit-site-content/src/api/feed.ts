import { NextResponse } from 'next/server'
import { COMPONENTS, PPG_CONTENT_COMPONENTS, isPpgContentComponent, type ContentComponent } from '@cms-kit/core/content/components'
import { getPublishedFeed } from '../content.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Public feed: `GET /content?component=news,notice&limit=12&parent=/news`. Only published records are returned. */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const components = (url.searchParams.get('component') ?? '').split(',').map((value) => value.trim()).filter(isPpgContentComponent)
  if (!components.length) return NextResponse.json({ error: 'Provide ?component=<type>[,<type>]. Known: ' + PPG_CONTENT_COMPONENTS.join(', ') }, { status: 400 })
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('limit')) || 12))
  try {
    const items = await getPublishedFeed(components, limit, url.searchParams.get('parent') || undefined)
    return NextResponse.json({ items }, { headers: { 'Cache-Control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300' } })
  } catch (error) {
    console.error('[site-content] feed failed', error)
    return NextResponse.json({ error: 'Content is unavailable.' }, { status: 503 })
  }
}
