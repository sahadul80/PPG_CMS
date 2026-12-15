import { NextResponse } from 'next/server'
import { readCmsSettingValueInfo } from '../server/settings-store.js'
import { normalizeThemeTypographySettings, THEME_TYPOGRAPHY_SETTING_KEY } from '../theme/themeTypography.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Public theme/typography settings for the front-end. */
export async function GET() {
  try {
    const info = await readCmsSettingValueInfo(THEME_TYPOGRAPHY_SETTING_KEY)
    if (!info.value) return NextResponse.json({ error: 'Theme typography has not been initialized in MySQL. Run npm run cms:migrate.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
    return NextResponse.json({ typography: normalizeThemeTypographySettings(info.value) }, { headers: { 'Cache-Control': 'no-store', 'X-Cms-Data-Source': 'mysql' } })
  } catch (error) {
    console.error('[Theme API] MySQL settings read failed:', error)
    return NextResponse.json({ error: 'MySQL database is unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
