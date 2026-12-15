
import type { ExternalValue } from '../types/json.js'
import { NextResponse } from 'next/server'
import { revalidatePath, revalidateTag } from 'next/cache'
import { requireAdmin } from '../server/guard.js'
import { db } from '../server/db.js'
import { siteSettings } from '../server/schema.js'
import { readCmsSettingValueInfo } from '../server/settings-store.js'
import { auditAdminAction } from '../server/security.js'
import {
  normalizeThemeTypographySettings,
  THEME_TYPOGRAPHY_SETTING_KEY,
} from '../theme/themeTypography.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const headers = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers })
}

/**
 * Public typography read endpoint.
 */
export async function GET() {
  try {
    const result = await readCmsSettingValueInfo<ExternalValue>(
      THEME_TYPOGRAPHY_SETTING_KEY,
    )
    if (!result.value) return jsonError('Theme typography is missing from MySQL. Run npm run cms:migrate.', 503)

    return NextResponse.json(
      {
        typography: normalizeThemeTypographySettings(result.value),
        dataSource: result.source,
        snapshotAt: null,
        snapshotAgeMs: null,
        readOnly: false,
      },
      {
        headers: {
          ...headers,
          'X-Cms-Data-Source': 'mysql',
        },
      },
    )
  } catch (error) {
    console.error('[Typography API] Failed to load settings:', error)
    return jsonError('Unable to load typography settings.', 503)
  }
}

/**
 * Protected typography update endpoint.
 * Requires an authenticated admin or editor.
 */
export async function PUT(request: Request) {
  try {
    const guard = await requireAdmin('admin', 'editor')

    if (guard.denied) {
      return guard.denied
    }

    if (!db) {
      return jsonError('MySQL database is not configured.', 503)
    }

    let payload: { typography?: ExternalValue } | null

    try {
      payload = await request.json()
    } catch {
      return jsonError('Invalid JSON request body.', 400)
    }

    if (
      !payload ||
      !payload.typography ||
      typeof payload.typography !== 'object' ||
      Array.isArray(payload.typography)
    ) {
      return jsonError(
        'A valid typography configuration is required.',
        400,
      )
    }

    const typography = normalizeThemeTypographySettings(
      payload.typography,
    )

    await db
      .insert(siteSettings)
      .values({
        key: THEME_TYPOGRAPHY_SETTING_KEY,
        value: typography,
        updatedAt: new Date(),
      })
      .onDuplicateKeyUpdate({ set: { value: typography, updatedAt: new Date() } })

    revalidateTag('site-content', { expire: 0 })
    revalidatePath('/', 'layout')

    await auditAdminAction({
      actorEmail: guard.admin!.email,
      action: 'theme.typography.update',
      entity: 'theme',
      entityId: 'site-theme',
      metadata: { typography },
      request,
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Typography settings updated successfully.',
        typography,
      },
      { headers },
    )
  } catch (error) {
    console.error('[Typography API] Failed to update settings:', error)

    return jsonError(
      'Unable to save typography settings.',
      503,
    )
  }
}
