import { NextResponse } from 'next/server'
import { readCmsSettingValueInfo } from '@cms-kit/core/server/settings-store'
import { normalizeWebsiteEssentials } from '../websiteEssentials.js'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
const PUBLIC_CACHE = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400'

export async function GET() {
  try {
    const result = await readCmsSettingValueInfo('cms-document:website-essentials.json')
    if (!result.value) return NextResponse.json({ error: 'Website essentials have not been initialized in MySQL. Run npm run cms:migrate.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
    const normalized = normalizeWebsiteEssentials(result.value)
    const value = { ...normalized, locations: normalized.locations, staff: normalized.staff.filter((person) => person.published) }
    return NextResponse.json(value, { headers: {
      'Cache-Control': PUBLIC_CACHE,
      'X-Website-Essentials-Configured': result.value !== null ? 'true' : 'false',
      'X-Cms-Data-Source': 'mysql',
    } })
  } catch (error) {
    console.error('Website essentials MySQL read failed.', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Website essentials are unavailable because the MySQL database could not be read.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
