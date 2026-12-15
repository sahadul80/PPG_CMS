import { NextResponse } from 'next/server'
import { getPublishedFeed } from '@cms-kit/site-content'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const testimonials = await getPublishedFeed(['success-story'], 100, '/community/case-studies')
    return NextResponse.json({ testimonials })
  } catch {
    return NextResponse.json({ message: 'Published stories are unavailable from the CMS database.' }, { status: 503 })
  }
}
