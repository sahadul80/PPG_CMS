import type { ExternalValue } from '@cms-kit/core/types/json'
import { NextResponse } from 'next/server'
import { readCmsSettingValue } from '@cms-kit/core/server/settings-store'
import { FOOTER_CONFIG_SETTING_KEY, normalizeFooterConfig } from '../footer/footerConfig.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Public footer configuration. */
export async function GET() {
  try {
    const value = await readCmsSettingValue<ExternalValue>(FOOTER_CONFIG_SETTING_KEY)
    if (!value) return NextResponse.json({ error: 'Footer configuration is missing from MySQL. Run npm run cms:migrate.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
    return NextResponse.json({ footer: normalizeFooterConfig(value) }, { headers: { 'Cache-Control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300', 'X-Cms-Data-Source': 'mysql' } })
  } catch (error) {
    console.error('[footer-config] MySQL read failed.', error)
    return NextResponse.json({ error: 'Footer configuration is unavailable because MySQL could not be read.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
