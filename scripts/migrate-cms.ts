import { createRequire } from 'node:module'
import type { CmsPlugin } from '@cms-kit/core/plugin'

// Load the same environment variables used by Next.js before importing the
// database module, because the MySQL pool reads DATABASE_URL at module load.
const require = createRequire(import.meta.url)
const { loadEnvConfig } = require('@next/env') as typeof import('@next/env')
loadEnvConfig(process.cwd())

async function main() {
  // Import only the migration runner and migration data. Do NOT import
  // cms.config.ts here: each plugin config also imports React admin pages,
  // which must never be evaluated by a standalone Node migration process.
  const [
    { runMigrations },
    dbLifecycle,
    core,
    navigation,
    siteContent,
    pageBuilder,
    settings,
    recruitment,
    ppgInquiries,
  ] = await Promise.all([
    import('@cms-kit/core/server/migrate'),
    import('@cms-kit/core/server/db'),
    import('../packages/cms-kit-core/dist/migrations.generated.js'),
    import('../packages/cms-kit-navigation/dist/migrations.generated.js'),
    import('../packages/cms-kit-site-content/dist/migrations.generated.js'),
    import('../packages/cms-kit-page-builder/dist/migrations.generated.js'),
    import('../packages/cms-kit-settings/dist/migrations.generated.js'),
    import('../packages/cms-kit-recruitment/dist/migrations.generated.js'),
    import('../src/cms/ppg-inquiries-migrations.js'),
  ])

  // Preserve the same dependency order used in cms.config.ts.
  const migrationPlugins: CmsPlugin[] = [
    { id: 'core', name: 'Core', version: '0.1.0', migrations: core.migrations },
    { id: 'navigation', name: 'Navigation', version: '0.1.0', migrations: navigation.migrations },
    { id: 'site-content', name: 'Site content', version: '0.1.0', migrations: siteContent.migrations },
    { id: 'page-builder', name: 'Page builder', version: '0.1.0', migrations: pageBuilder.migrations },
    { id: 'settings', name: 'Settings', version: '0.1.0', migrations: settings.migrations },
    { id: 'recruitment', name: 'Recruitment', version: '0.1.0', migrations: recruitment.migrations },
    { id: 'ppg-inquiries', name: 'PPG Enquiries', version: '1.0.0', migrations: ppgInquiries.ppgInquiriesMigrations },
  ]

  try {
    await runMigrations(migrationPlugins, {
      log: (message: string) => process.stdout.write(`${message}\n`),
    })
    if (!dbLifecycle.db) throw new Error('DATABASE_URL is not configured. The CMS migration cannot continue.')
    await ensureSiteSettingsIdColumn(dbLifecycle.db)
    await seedCmsInstallation()
    process.stdout.write('People Pulse Global CMS database and initial website configuration are ready.\n')
  } finally {
    // mysql2 pools keep idle sockets alive; without closing this pool the
    // migration/seed command prints success but never returns control to npm.
    await dbLifecycle.closeDbPool()
  }
}

/**
 * Upgrade the original natural-key-only settings table to the current typed
 * schema. This runs before the seed reads site_settings.id and is safe on both
 * fresh and previously migrated MySQL installations.
 */
type CmsDatabase = NonNullable<typeof import('@cms-kit/core/server/db').db>
async function ensureSiteSettingsIdColumn(database: CmsDatabase) {
  const { sql } = await import('drizzle-orm')
  const columns = await database.execute(sql`SELECT COLUMN_NAME, EXTRA FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'site_settings'`)
  const rows = columns.rows as Array<{ COLUMN_NAME: string; EXTRA: string }>
  const hasId = rows.some((row) => row.COLUMN_NAME === 'id')
  if (!hasId) {
    await database.execute(sql`ALTER TABLE site_settings
      DROP PRIMARY KEY,
      ADD COLUMN id BIGINT NOT NULL AUTO_INCREMENT FIRST,
      ADD PRIMARY KEY (id),
      ADD UNIQUE KEY site_settings_key_unique (\`key\`)`)
    return
  }
  const indexes = await database.execute(sql`SELECT COLUMN_NAME, INDEX_NAME, NON_UNIQUE
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'site_settings'`)
  const indexRows = indexes.rows as Array<{ COLUMN_NAME: string; INDEX_NAME: string; NON_UNIQUE: number }>
  const hasIdPrimaryKey = indexRows.some((row) => row.INDEX_NAME === 'PRIMARY' && row.COLUMN_NAME === 'id')
  const hasKeyUnique = indexRows.some((row) => row.COLUMN_NAME === 'key' && row.INDEX_NAME !== 'PRIMARY' && row.NON_UNIQUE === 0)
  if (!hasIdPrimaryKey) {
    await database.execute(sql`ALTER TABLE site_settings DROP PRIMARY KEY, ADD PRIMARY KEY (id)`)
  }
  if (!hasKeyUnique) {
    await database.execute(sql`ALTER TABLE site_settings ADD UNIQUE KEY site_settings_key_unique (\`key\`)`)
  }
  const idColumn = rows.find((row) => row.COLUMN_NAME === 'id')
  if (!idColumn?.EXTRA?.toLowerCase().includes('auto_increment')) {
    await database.execute(sql`ALTER TABLE site_settings MODIFY COLUMN id BIGINT NOT NULL AUTO_INCREMENT`)
  }
}

/**
 * First-install seed: the database is the only source of editable website data.
 * All writes are idempotent and use INSERT IGNORE / duplicate-safe lookups so
 * rerunning migrations never overwrites an editor's saved configuration.
 */
async function seedCmsInstallation() {
  const [coreDb, drizzle, siteConfig, contentRegistry, footerModule, typographyModule, essentialsModule, recruitmentFormModule, recruitmentProcessModule, companyModule] = await Promise.all([
    import('@cms-kit/core/server/db'),
    import('drizzle-orm'),
    import('@cms-kit/settings/site-config'),
    import('@cms-kit/core/content/components'),
    import('@cms-kit/navigation/footer/footerConfig'),
    import('@cms-kit/core/theme/themeTypography'),
    import('@cms-kit/settings/websiteEssentials'),
    import('../packages/cms-kit-recruitment/src/jobApplicationForm.js'),
    import('../packages/cms-kit-recruitment/src/jobApplicationProcess.js'),
    import('../src/app/lib/ppg-company-content.js'),
  ])
  const database = coreDb.db
  if (!database) throw new Error('DATABASE_URL is not configured. The CMS seed cannot run without Hostinger MySQL.')
  const sql = drizzle.sql
  const site = await siteConfig.getActiveCmsSite()
  const company = companyModule.defaultCmsContent.company
  // The PPG deployment is English-only. Keep legacy bilingual columns/keys
  // structurally valid for the shared CMS schema, but never seed Bengali copy.
  const bilingual = (value: string) => ({ en: value, bn: '' })
  const withoutBengali = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(withoutBengali)
    if (!value || typeof value !== 'object') return value
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key, key === 'bn' || key.endsWith('Bn') || key.endsWith('_bn') ? '' : withoutBengali(item),
    ]))
  }

  const siteIdentity = {
    name: company.name,
    alternateName: company.name,
    canonicalUrl: company.website,
    title: company.name,
    description: company.strapline,
    keywords: ['recruitment', 'temporary staffing', 'commercial cleaning', 'business support', 'visa processing support'],
    foundingDate: '',
    logo: '/img/ppg_logo.png',
    ogImage: '/img/ppg_logo.png',
  }
  await database.execute(sql`UPDATE cms_sites SET identity = ${JSON.stringify(siteIdentity)}, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${site.id} AND JSON_LENGTH(identity) = 0`)

  const portfolio = {
    brandIdentity: {
      name: bilingual(company.name),
      descriptor: bilingual(company.headline),
      tagline: bilingual(company.strapline),
      summary: bilingual(company.introduction),
      logo: '/img/ppg_logo.png',
    },
    about: bilingual(company.introduction),
    mission: bilingual(company.mission),
    vision: bilingual('To build trusted professional relationships and create meaningful opportunities for people, businesses and communities.'),
    values: companyModule.defaultCmsContent.reasons.map((reason: { id: string; title: string; description: string }) => ({
      id: reason.id, title: bilingual(reason.title), description: bilingual(reason.description),
    })),
    teams: [], governingBody: [], executiveCommittee: [], seniorManagement: [],
    customProperties: { location: company.location, phone: company.phone, website: company.website },
    services: companyModule.defaultCmsContent.services,
    operations: companyModule.defaultCmsContent.operations,
    communityProjects: companyModule.defaultCmsContent.communityProjects,
    reasons: companyModule.defaultCmsContent.reasons,
    contactEmails: companyModule.defaultCmsContent.contactEmails,
    footerNote: companyModule.defaultCmsContent.footerNote,
  }
  const globalDocument = {
    siteIdentity,
    images: { logo: '/img/ppg_logo.png' },
    contactInfo: {
      phones: [company.phone],
      emails: companyModule.defaultCmsContent.contactEmails.map((entry: { email: string }) => entry.email),
      address: company.location,
    },
    portfolio,
  }
  await database.execute(sql`INSERT INTO site_global_state (id, value, updated_at, site_id)
    VALUES (1, ${JSON.stringify(globalDocument)}, CURRENT_TIMESTAMP(3), ${site.id})
    ON DUPLICATE KEY UPDATE id = id`)

  // One-time brand repair for databases previously populated by a different
  // starter site. It runs only before the migration marker exists, and only
  // when the stored brand name is not People Pulse Global Ltd. Later admin
  // edits are therefore preserved by subsequent seed runs.
  const brandBaselineKey = 'ppg-brand-baseline-v1'
  const brandBaseline = await database.execute(sql`SELECT id FROM site_settings WHERE site_id = ${site.id} AND \`key\` = ${brandBaselineKey} LIMIT 1`)
  if (!brandBaseline.rows?.length) {
    const existingGlobalResult = await database.execute(sql`SELECT value FROM site_global_state WHERE id = 1 LIMIT 1`)
    const decodeObject = (value: unknown): Record<string, any> => {
      if (typeof value === 'string') {
        try { const parsed = JSON.parse(value); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, any> : {} } catch { return {} }
      }
      return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
    }
    const existingGlobal = decodeObject(existingGlobalResult.rows?.[0] && (existingGlobalResult.rows[0] as Record<string, unknown>).value)
    const existingPortfolio = decodeObject(existingGlobal.portfolio)
    const existingBrand = decodeObject(existingPortfolio.brandIdentity)
    const storedBrandName = typeof existingBrand.name === 'string' ? existingBrand.name : String(decodeObject(existingBrand.name).en || '')
    if (storedBrandName.trim().toLowerCase() !== company.name.toLowerCase()) {
      const ppgBrand = {
        ...existingBrand,
        name: bilingual(company.name),
        descriptor: bilingual(company.headline),
        tagline: bilingual(company.strapline),
        summary: bilingual(company.introduction),
        logo: '/img/ppg_logo.png',
      }
      const repairedGlobal = {
        ...existingGlobal,
        siteIdentity,
        images: { ...decodeObject(existingGlobal.images), logo: '/img/ppg_logo.png' },
        contactInfo: {
          ...decodeObject(existingGlobal.contactInfo),
          phones: [company.phone],
          emails: companyModule.defaultCmsContent.contactEmails.map((entry: { email: string }) => entry.email),
          address: company.location,
        },
        portfolio: {
          ...existingPortfolio,
          brandIdentity: ppgBrand,
          about: bilingual(company.introduction),
          mission: bilingual(company.mission),
          vision: bilingual('To build trusted professional relationships and create meaningful opportunities for people, businesses and communities.'),
          values: companyModule.defaultCmsContent.reasons.map((reason: { id: string; title: string; description: string }) => ({ id: reason.id, title: bilingual(reason.title), description: bilingual(reason.description) })),
          teams: [], governingBody: [], executiveCommittee: [], seniorManagement: [],
          customProperties: { location: company.location, phone: company.phone, website: company.website },
          services: companyModule.defaultCmsContent.services,
          operations: companyModule.defaultCmsContent.operations,
          communityProjects: companyModule.defaultCmsContent.communityProjects,
          reasons: companyModule.defaultCmsContent.reasons,
          contactEmails: companyModule.defaultCmsContent.contactEmails,
          footerNote: companyModule.defaultCmsContent.footerNote,
        },
      }
      await database.execute(sql`UPDATE site_global_state SET value = ${JSON.stringify(withoutBengali(repairedGlobal))}, updated_at = CURRENT_TIMESTAMP(3) WHERE id = 1`)
      await database.execute(sql`UPDATE cms_sites SET name = ${company.name}, identity = ${JSON.stringify(siteIdentity)}, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${site.id}`)
    }
    await database.execute(sql`INSERT IGNORE INTO site_settings (\`key\`, value, updated_at, site_id) VALUES (${brandBaselineKey}, ${JSON.stringify({ version: 1 })}, CURRENT_TIMESTAMP(3), ${site.id})`)
  }

  const settingSeeds: Array<[string, unknown]> = [
    ['cms-footer-layout', footerModule.DEFAULT_FOOTER_CONFIG],
    [typographyModule.THEME_TYPOGRAPHY_SETTING_KEY, typographyModule.DEFAULT_THEME_TYPOGRAPHY_SETTINGS],
    ['cms-document:website-essentials.json', essentialsModule.DEFAULT_WEBSITE_ESSENTIALS],
    ['cms-document:job-application-form.json', recruitmentFormModule.DEFAULT_JOB_APPLICATION_FORM],
    ['cms-document:job-application-process.json', recruitmentProcessModule.DEFAULT_JOB_APPLICATION_PROCESS],
  ]
  for (const [key, value] of settingSeeds) {
    await database.execute(sql`INSERT INTO site_settings (\`key\`, value, updated_at, site_id)
      VALUES (${key}, ${JSON.stringify(withoutBengali(value))}, CURRENT_TIMESTAMP(3), ${site.id})
      ON DUPLICATE KEY UPDATE \`key\` = VALUES(\`key\`)`)
  }

  // Register every content type and its editable fields for the CMS registry.
  const ppgComponentKeys = contentRegistry.PPG_CONTENT_COMPONENTS
  const ppgComponentSql = sql.join(ppgComponentKeys.map((key) => sql`${key}`), sql`, `)
  await database.execute(sql`UPDATE cms_content_type_definitions SET enabled = 0
    WHERE site_id = ${site.id} AND component_key NOT IN (${ppgComponentSql})`)
  const definitions = ppgComponentKeys.map((key) => contentRegistry.COMPONENTS[key]) as Array<{
    key: string; label: string; plural: string; description: string; fields: Array<{
      key: string; label: string; type: string; bilingual?: boolean; required?: boolean; options?: string[]; max?: number; help?: string
    }>
  }>
  for (const [index, component] of definitions.entries()) {
    const collectionPath = contentRegistry.getDefaultContentParent(component.key as never)
    await database.execute(sql`INSERT INTO cms_content_type_definitions
      (site_id, component_key, label, plural_label, description, collection_path, detail_path_pattern, fields_schema, capabilities, enabled, sort_order)
      VALUES (${site.id}, ${component.key}, ${component.label}, ${component.plural}, ${component.description}, ${collectionPath}, ${`${collectionPath.replace(/\/$/, '')}/:slug`}, ${JSON.stringify(component.fields)}, ${JSON.stringify({ create: true, read: true, update: true, delete: true, publish: true })}, 1, ${index})
      ON DUPLICATE KEY UPDATE label = VALUES(label), plural_label = VALUES(plural_label), description = VALUES(description), collection_path = VALUES(collection_path), detail_path_pattern = VALUES(detail_path_pattern), fields_schema = VALUES(fields_schema), capabilities = VALUES(capabilities), enabled = VALUES(enabled), sort_order = VALUES(sort_order)`)
    for (const [fieldIndex, field] of component.fields.entries()) {
      await database.execute(sql`INSERT INTO cms_content_field_definitions
        (site_id, component_key, field_key, label, field_type, localized, required, options, validation, help_text, sort_order)
        VALUES (${site.id}, ${component.key}, ${field.key}, ${field.label}, ${field.type}, ${field.bilingual ? 1 : 0}, ${field.required ? 1 : 0}, ${JSON.stringify(field.options ?? [])}, ${JSON.stringify({ ...(field.max ? { max: field.max } : {}) })}, ${field.help ?? null}, ${fieldIndex})
        ON DUPLICATE KEY UPDATE label = VALUES(label), field_type = VALUES(field_type), localized = VALUES(localized), required = VALUES(required), options = VALUES(options), validation = VALUES(validation), help_text = VALUES(help_text), sort_order = VALUES(sort_order)`)
    }
  }

  const pipelines = [
    ['navigation', 'nav_items'], ['content', 'cms_content_items'], ['pages', 'pages'],
    ['settings', 'site_settings'], ['website', 'cms_sites'], ['media', 'media_items'],
    ['users', 'cms_users'], ['enquiries', 'ppg_inquiries'], ['recruitment', 'job_applications'],
  ] as const
  for (const [domain, table] of pipelines) {
    await database.execute(sql`INSERT INTO cms_data_pipelines
      (site_id, domain_key, source_table, primary_key_column, read_enabled, write_enabled, read_strategy, write_strategy, fallback_strategy, field_mapping, validation_rules, pipeline_options, enabled)
      VALUES (${site.id}, ${domain}, ${table}, 'id', 1, 1, 'relational', 'relational', 'none', '{}', '{}', '{}', 1)
      ON DUPLICATE KEY UPDATE domain_key = VALUES(domain_key)`)
  }

  // Primary public navigation is seeded once. Every label and URL is then
  // editable through CMS → Site navigation; no runtime hard-coded fallback is used.
  await database.execute(sql`INSERT INTO nav_groups (\`key\`, label_en, label_bn, sort_order, site_id)
    VALUES ('primary', 'Primary navigation', '', 0, ${site.id})
    ON DUPLICATE KEY UPDATE \`key\` = VALUES(\`key\`)`)
  const groupRow = (await database.execute(sql`SELECT id FROM nav_groups WHERE \`key\` = 'primary' LIMIT 1`)).rows[0] as { id: number | string } | undefined
  if (!groupRow) throw new Error('Unable to initialize the primary CMS navigation group.')
  const groupId = Number(groupRow.id)
  const ensureMenuItem = async (parentId: number | null, item: { label: string; href: string; type?: 'page' | 'folder' }, order: number) => {
    const menuType = item.type ?? 'page'
    const existing = (await database.execute(sql`SELECT id FROM nav_items
      WHERE group_id = ${groupId} AND parent_id <=> ${parentId} AND href = ${item.href} AND menu_type = ${menuType}
      ORDER BY id LIMIT 1`)).rows[0] as { id: number | string } | undefined
    if (existing) return Number(existing.id)
    const inserted = await database.execute(sql`INSERT INTO nav_items
      (group_id, parent_id, label_en, label_bn, href, featured, sort_order, content_types, menu_type, section_count, section_content_type, section_button_type, is_visible, site_id)
      VALUES (${groupId}, ${parentId}, ${item.label}, '', ${item.href}, 0, ${order}, '[]', ${menuType}, 1, 'richText', 'none', 1, ${site.id})`)
    if (!inserted.insertId) throw new Error(`Unable to seed navigation item: ${item.label}`)
    return Number(inserted.insertId)
  }
  const homeId = await ensureMenuItem(null, { label: 'Home', href: '/' }, 0)
  const groups = [
    { label: 'Services', order: 1, items: [
      ['All services', '/services'], ['Recruitment & employment', '/services/recruitment-employment'],
      ['Temporary staffing', '/services/temporary-staffing'], ['Commercial cleaning', '/services/commercial-cleaning'],
      ['Community & business support', '/services/community-business-support'],
    ] },
    { label: 'Visa support', order: 2, items: [
      ['Visa processing support', '/services/visa-processing'], ['Visitor visas', '/services/visa-processing/visitor-visas'],
      ['Work and business visas', '/services/visa-processing/work-and-business-visas'], ['Student visas', '/services/visa-processing/student-visas'],
      ['Settlement visas', '/services/visa-processing/settlement-visas'], ['Transit visas', '/services/visa-processing/transit-visas'],
      ['Asylum and refugee visas', '/services/visa-processing/asylum-and-refugee-visas'],
    ] },
    { label: 'About', order: 3, items: [['Who we are', '/about'], ['Our service approach', '/about/service-approach']] },
    { label: 'Careers', order: 4, items: [['Current vacancies', '/careers'], ['Application process', '/careers/application-process']] },
    { label: 'Community', order: 5, items: [['Community initiatives', '/community']] },
  ] as Array<{ label: string; order: number; items: Array<[string, string]> }>
  for (const entry of groups) {
    const parentId = await ensureMenuItem(homeId, { label: entry.label, href: '', type: 'folder' }, entry.order)
    for (const [index, [label, href]] of entry.items.entries()) {
      await ensureMenuItem(parentId, { label, href }, index)
    }
  }
  await ensureMenuItem(homeId, { label: 'Contact', href: '/contact' }, 6)

  // Promote the PPG service catalogue and homepage sections into first-class
  // Site Content collections. The canonical source is the PPG-owned project
  // catalogue in ppg-company-content.ts, never an inherited site-global JSON
  // document that may have originated from another project. INSERT IGNORE keeps
  // records already customised by the PPG administrator.
  const services = companyModule.defaultCmsContent.services as Array<{
    id: string; number: string; name: string; sicCode: string; tagline: string; description: string;
    features: string[]; audiences: string[]; sectors: string[]; employerNote: string; candidateNote: string;
    commitment: string; goal?: string; image?: string; imageAlt?: string; cleaningVideoType?: string; cleaningVideoUrl?: string;
  }>
  for (const [index, service] of services.entries()) {
    const attributes = {
      number: service.number || String(index + 1).padStart(2, '0'),
      sicCode: service.sicCode || '', tagline: service.tagline || '',
      features: (service.features || []).join('\n'), audiences: (service.audiences || []).join('\n'), sectors: (service.sectors || []).join('\n'),
      employerNote: service.employerNote || '', candidateNote: service.candidateNote || '',
      commitment: service.commitment || '', goal: service.goal || '', imageAlt: service.imageAlt || service.name,
      cleaningVideoType: service.cleaningVideoType || 'none', cleaningVideoUrl: service.cleaningVideoUrl || '',
      routeParent: '/services', imageManaged: 'false',
    }
    await database.execute(sql`INSERT IGNORE INTO cms_content_items
      (component, slug, title_en, title_bn, summary_en, summary_bn, body_en, body_bn, image_src, published_at, status, attributes, sort_order, site_id, route_parent)
      VALUES ('service', ${service.id}, ${service.name}, '', ${service.tagline || ''}, '', ${service.description || ''}, '', ${service.image || null}, CURRENT_DATE, 'published', ${JSON.stringify(attributes)}, ${index}, ${site.id}, '/services')`)
  }

  // Seed every detailed offering from the supplied PPG template as a child
  // record under its parent service. These are real CMS-editable records, not
  // hard-coded UI cards. INSERT IGNORE preserves any administrator-edited row.
  const serviceOfferings = companyModule.defaultPpgServiceOfferings as Array<{
    id: string; parentServiceId: string; category: string; categoryDescription: string;
    number: string; name: string; description: string; features: string[];
  }>
  for (const [index, offering] of serviceOfferings.entries()) {
    const attributes = {
      number: offering.number,
      tagline: offering.category,
      serviceCategory: offering.category,
      categoryDescription: offering.categoryDescription,
      features: (offering.features || []).join('\n'),
      routeParent: `/services/${offering.parentServiceId}`,
      parentServiceId: offering.parentServiceId,
      imageManaged: 'false',
    }
    await database.execute(sql`INSERT IGNORE INTO cms_content_items
      (component, slug, title_en, title_bn, summary_en, summary_bn, body_en, body_bn, image_src, published_at, status, attributes, sort_order, site_id, route_parent)
      VALUES ('service', ${offering.id}, ${offering.name}, '', ${offering.category}, '', ${offering.description}, '', NULL, CURRENT_DATE, 'published', ${JSON.stringify(attributes)}, ${index}, ${site.id}, ${`/services/${offering.parentServiceId}`})`)
  }

  const operations = companyModule.defaultCmsContent.operations as Array<{ id: string; title: string; summary: string; steps: string[] }>
  for (const [index, operation] of operations.entries()) {
    const attributes = { steps: (operation.steps || []).join('\n'), displayOrder: index, routeParent: '/about/service-approach', imageManaged: 'false' }
    await database.execute(sql`INSERT IGNORE INTO cms_content_items
      (component, slug, title_en, title_bn, summary_en, summary_bn, body_en, body_bn, image_src, published_at, status, attributes, sort_order, site_id, route_parent)
      VALUES ('operation', ${operation.id}, ${operation.title}, '', ${operation.summary || ''}, '', ${operation.summary || ''}, '', NULL, CURRENT_DATE, 'published', ${JSON.stringify(attributes)}, ${index}, ${site.id}, '/about/service-approach')`)
  }

  const reasons = companyModule.defaultCmsContent.reasons as Array<{ id: string; title: string; description: string }>
  for (const [index, reason] of reasons.entries()) {
    const attributes = { displayOrder: index, routeParent: '/', imageManaged: 'false' }
    await database.execute(sql`INSERT IGNORE INTO cms_content_items
      (component, slug, title_en, title_bn, summary_en, summary_bn, body_en, body_bn, image_src, published_at, status, attributes, sort_order, site_id, route_parent)
      VALUES ('reason', ${reason.id}, ${reason.title}, '', ${reason.description || ''}, '', ${reason.description || ''}, '', NULL, CURRENT_DATE, 'published', ${JSON.stringify(attributes)}, ${index}, ${site.id}, '/')`)
  }

  const statistics = companyModule.defaultCmsContent.statistics as Array<{ id: string; value: string; label: string; icon: string }>
  for (const [index, statistic] of statistics.entries()) {
    const attributes = { value: statistic.value || '', icon: statistic.icon || 'users', displayOrder: index, routeParent: '/about/impact', imageManaged: 'false' }
    await database.execute(sql`INSERT IGNORE INTO cms_content_items
      (component, slug, title_en, title_bn, summary_en, summary_bn, body_en, body_bn, image_src, published_at, status, attributes, sort_order, site_id, route_parent)
      VALUES ('stat', ${statistic.id}, ${statistic.label}, '', '', '', '', '', NULL, CURRENT_DATE, 'published', ${JSON.stringify(attributes)}, ${index}, ${site.id}, '/about/impact')`)
  }

  const communityProjects = companyModule.defaultCmsContent.communityProjects as Array<{ id: string; title: string; description: string; image?: string }>
  for (const [index, project] of communityProjects.entries()) {
    const attributes = { routeParent: '/community', imageManaged: 'false' }
    await database.execute(sql`INSERT IGNORE INTO cms_content_items
      (component, slug, title_en, title_bn, summary_en, summary_bn, body_en, body_bn, image_src, published_at, status, attributes, sort_order, site_id, route_parent)
      VALUES ('project', ${project.id}, ${project.title}, '', ${project.description || ''}, '', ${project.description || ''}, '', ${project.image || null}, CURRENT_DATE, 'published', ${JSON.stringify(attributes)}, ${index}, ${site.id}, '/community')`)
  }

  // Materialise canonical Page Builder documents during installation, not on the
  // first public request. This creates the editable homepage starter composition
  // and page records for every local navigation destination in MySQL.
  const { getCmsMenuIndex } = await import('@cms-kit/page-builder/documents')
  await getCmsMenuIndex()
  // Import the previous public JSX content into structured Page Builder sections.
  // This is idempotent and never replaces a page that an administrator has authored.
  const { visaCategories, slugifyVisaCategory } = await import('../src/app/lib/visa-categories.js')
  const { seedPpgPageDocuments } = await import('./ppg-page-seed.js')
  await seedPpgPageDocuments({ database, sql, siteId: Number(site.id), services, visaCategories, slugifyVisaCategory, company: companyModule.defaultCmsContent.company, contactEmails: companyModule.defaultCmsContent.contactEmails })
}

main().catch(async (error: unknown) => {
  console.error('CMS migration failed:', error)
  // Also release the pool when a migration or seed fails part-way through.
  try {
    const { closeDbPool } = await import('@cms-kit/core/server/db')
    await closeDbPool()
  } catch (closeError) {
    console.error('Unable to close the MySQL pool after migration failure:', closeError)
  }
  process.exitCode = 1
})
