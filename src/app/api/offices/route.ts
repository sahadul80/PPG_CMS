import { NextResponse } from 'next/server'
import { readCmsSettingValue } from '@cms-kit/core/server/settings-store'
import type { ExternalValue } from '@cms-kit/core/types/json'
import { normalizeWebsiteEssentials } from '@cms-kit/settings/websiteEssentials'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const raw = await readCmsSettingValue<ExternalValue>('cms-document:website-essentials.json')
    const essentials = normalizeWebsiteEssentials(raw)
    return NextResponse.json({ offices: essentials.locations })
  } catch {
    return NextResponse.json({ message: 'Office information is unavailable from the CMS database.' }, { status: 503 })
  }
}
