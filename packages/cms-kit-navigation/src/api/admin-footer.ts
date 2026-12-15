import type { ExternalValue } from '@cms-kit/core/types/json'
import { NextResponse } from 'next/server'
import { revalidatePath, revalidateTag } from 'next/cache'
import { requireAdmin } from '@cms-kit/core/server/guard'
import { db } from '@cms-kit/core/server/db'
import { siteSettings } from '@cms-kit/core/server/schema'
import { readCmsSettingValueInfo } from '@cms-kit/core/server/settings-store'
import { auditAdminAction } from '@cms-kit/core/server/security'
import { FOOTER_CONFIG_SETTING_KEY, normalizeFooterConfig } from '../footer/footerConfig.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const guard = await requireAdmin('admin', 'editor')
  if (guard.denied) return guard.denied
  try {
    const result = await readCmsSettingValueInfo<ExternalValue>(FOOTER_CONFIG_SETTING_KEY)
    if (!result.value) return NextResponse.json({ error: 'Footer configuration is missing from MySQL. Run npm run cms:migrate.' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } })
    return NextResponse.json({ footer: normalizeFooterConfig(result.value), dataSource: 'mysql', snapshotAt: null, snapshotAgeMs: null, readOnly: false }, {
      headers: {
        'Cache-Control': 'no-store',
        'X-Cms-Data-Source': 'mysql',
      },
    })
  } catch (error) {
    console.error('[footer-config] Unable to load footer configuration.', error)
    return NextResponse.json({ error: 'Unable to load footer configuration.' }, { status: 503 })
  }
}

export async function PUT(request: Request) {
  const guard = await requireAdmin('admin', 'editor')
  if (guard.denied) return guard.denied
  if (!db) return NextResponse.json({ error: 'MySQL is not configured.' }, { status: 503 })

  const payload = await request.json().catch(() => null) as { footer?: ExternalValue } | null
  if (!payload || !payload.footer || typeof payload.footer !== 'object' || Array.isArray(payload.footer)) {
    return NextResponse.json({ error: 'A valid footer configuration is required.' }, { status: 400 })
  }

  try {
    const footer = normalizeFooterConfig(payload.footer)
    await db.insert(siteSettings).values({ key: FOOTER_CONFIG_SETTING_KEY, value: footer, updatedAt: new Date() }).onDuplicateKeyUpdate({ set: { value: footer, updatedAt: new Date() } })
    revalidateTag('site-content', 'max')
    revalidatePath('/')
    await auditAdminAction({
      actorEmail: guard.admin!.email,
      action: 'footer.layout.update',
      entity: 'footer',
      entityId: 'site-footer',
      metadata: { enabled: footer.enabled, layoutColumns: footer.layoutColumns, sectionCount: footer.sections.length },
      request,
    })
    return NextResponse.json({ ok: true, footer }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[footer-config] Unable to save footer configuration.', error)
    return NextResponse.json({ error: 'Unable to save footer configuration.' }, { status: 503 })
  }
}
