import 'server-only'
import { sql } from 'drizzle-orm'
import { db } from './db.js'

let activeSiteIdRequest: Promise<number> | null = null

/**
 * Resolve the CMS site configured for this deployment.
 *
 * Keep this resolver in @cms-kit/core because media and other core APIs need
 * the active site without depending on the settings plugin (which itself
 * depends on core). The settings plugin uses the same environment convention.
 *
 * A fresh installation starts with a neutral `default` site at id=1. Rename
 * that row to the configured key before the upsert so all existing site_id
 * references remain attached to the same site.
 */
export async function getActiveCmsSiteId(): Promise<number> {
  if (!db) throw new Error('DATABASE_URL is not configured.')

  activeSiteIdRequest ??= (async () => {
    const siteKey = (process.env.CMS_SITE_KEY || 'people-pulse-global').trim().slice(0, 120) || 'people-pulse-global'
    const siteName = (process.env.CMS_SITE_NAME || 'People Pulse Global Ltd').trim()
    const baseUrl = (process.env.CMS_SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/$/, '')

    let inferredDomain = ''
    if (baseUrl) {
      try {
        inferredDomain = new URL(baseUrl).hostname
      } catch {
        throw new Error('CMS_SITE_URL / NEXT_PUBLIC_SITE_URL must be a valid absolute URL.')
      }
    }
    const primaryDomain = (process.env.CMS_SITE_DOMAIN || inferredDomain).trim()
    const defaultLocale = 'en'
    const supportedLocales = ['en']

    if (siteKey !== 'default') {
      await db.execute(sql`
        UPDATE cms_sites
        SET site_key = ${siteKey}, updated_at = CURRENT_TIMESTAMP(3)
        WHERE id = 1 AND site_key = 'default'
      `)
    }

    await db.execute(sql`
      INSERT INTO cms_sites (site_key, name, primary_domain, base_url, default_locale, supported_locales)
      VALUES (
        ${siteKey}, ${siteName}, ${primaryDomain || null}, ${baseUrl || null},
        ${defaultLocale}, ${JSON.stringify(supportedLocales)}
      )
      ON DUPLICATE KEY UPDATE
        name = IF(${siteName} <> '', ${siteName}, cms_sites.name),
        primary_domain = COALESCE(NULLIF(${primaryDomain || null}, ''), cms_sites.primary_domain),
        base_url = COALESCE(NULLIF(${baseUrl || null}, ''), cms_sites.base_url),
        default_locale = ${defaultLocale},
        supported_locales = ${JSON.stringify(supportedLocales)},
        updated_at = CURRENT_TIMESTAMP(3)
    `)

    const result = await db.execute(sql`
      SELECT id FROM cms_sites WHERE site_key = ${siteKey} LIMIT 1
    `)
    const row = result.rows[0]
    const siteId = Number(row?.id)
    if (!Number.isSafeInteger(siteId) || siteId <= 0) {
      throw new Error('Unable to resolve the active CMS site record.')
    }
    return siteId
  })().catch((error) => {
    activeSiteIdRequest = null
    throw error
  })

  return activeSiteIdRequest
}

/** Clear the process cache after changing deployment/site configuration in tests. */
export function resetActiveCmsSiteIdCache(): void {
  activeSiteIdRequest = null
}
