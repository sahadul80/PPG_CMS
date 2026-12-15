import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const read = (file) => readFile(path.join(root, file), 'utf8')
const failures = []
const checks = []
const add = (name, ok, detail) => {
  checks.push({ name, ok, detail })
  if (!ok) failures.push(`${name}: ${detail}`)
}

const catalogPath = 'src/app/lib/ppg-route-seed-catalog.json'
const catalog = JSON.parse(await read(catalogPath))
const slugs = catalog.map((route) => route.slug)
const uniqueSlugs = new Set(slugs)
add('legacy route catalogue is unique', slugs.length === uniqueSlugs.size, `${slugs.length} entries; ${uniqueSlugs.size} unique slugs`)
add('route catalogue has structured copy', catalog.every((route) => Array.isArray(route.sections) && route.sections.some((section) => (section.body?.length || 0) + (section.images?.length || 0) + (section.links?.length || 0) + (section.videos?.length || 0) > 0)), 'Every legacy route has at least one section with text, image, link or video content')

const seed = await read('scripts/ppg-page-seed.ts')
add('canonical homepage is created by the MySQL seed', /slug:\s*'\/'[\s\S]{0,600}showPageHero:\s*false/.test(seed) && /saveHomepageDocument\(args\.database, args\.sql, args\.siteId, homePage\)/.test(seed), 'Homepage starter includes the restored visual section template and versioned, edit-preserving MySQL writer')
add('all legacy route entries are imported', /for\s*\(const route of catalog\)/.test(seed) && /savePageIfReplaceable\(args\.database, args\.sql, args\.siteId, page\)/.test(seed), 'The seed loops through every catalogue slug and writes editable page documents')
add('authored pages are protected during repeat seeding', /isReplaceableDocument\(existing\.render_cache\)/.test(seed) && /if\s*\(existing && !isReplaceableDocument/.test(seed), 'Existing non-scaffold page documents are preserved')
add('service and visa details are database-seeded', /createServicePage\(service\)/.test(seed) && /createVisaCategoryPage\(category/.test(seed), 'Published service and visa category records produce editable page documents')
add('team and resource pages are collection-backed', /slug:\s*'\/about\/team'[\s\S]*?liveFeed\('team'/.test(seed) && /slug:\s*'\/resources'[\s\S]*?collection\('report'/.test(seed), 'The staff directory and public resource library use live MySQL collections')

const migration = await read('scripts/migrate-cms.ts')
const packageJson = JSON.parse(await read('package.json'))
add('MySQL seed command is included and wired into installation', Boolean(packageJson.scripts?.['db:seed']) && Boolean(packageJson.scripts?.['db:seed:run']) && migration.includes("import('./ppg-page-seed.js')") && migration.includes('seedPpgPageDocuments'), 'npm run db:seed builds CMS packages, migrates MySQL and runs the PPG page/content seed')
const componentRegistry = await read('packages/cms-kit-core/src/content/components.ts')
const componentPolicy = await read('packages/cms-kit-core/src/content/component-policy.ts')
add('CMS collection registry exposes only People Pulse Global content types', /export const PPG_CONTENT_COMPONENTS: ContentComponent\[\] = \[\s*'service', 'operation', 'reason', 'project', 'news', 'team', 'notice', 'report', 'job', 'success-story', 'stat',\s*\]/.test(componentRegistry) && /PPG_CONTENT_COMPONENTS/.test(await read('packages/cms-kit-site-content/src/admin/SiteContentPage.tsx')) && /PPG_CONTENT_COMPONENTS/.test(await read('packages/cms-kit-site-content/src/api/admin-site-content.ts')) && /isPpgContentComponent/.test(await read('packages/cms-kit-site-content/src/api/feed.ts')), 'The Site Content selector, admin API and public feed use the exact PPG allowlist; unrelated generic toolkit types are not selectable')
add('Site Content list and public feeds are scoped to the PPG site and type allowlist', /getActiveCmsSiteId\(\)/.test(await read('packages/cms-kit-site-content/src/content.ts')) && /component IN \(\$\{ppgTypes\}\)/.test(await read('packages/cms-kit-site-content/src/content.ts')) && /components\.filter\(isPpgContentComponent\)/.test(await read('packages/cms-kit-site-content/src/content.ts')), 'Content reads, writes and feeds use the active site ID and PPG component allowlist')
add('template homepage composition is editable', ['hero', 'growth', 'visaFeature', 'marquee', 'about', 'services', 'sectors', 'operations', 'community', 'why', 'workTogether', 'contact'].every((key) => seed.includes(`homeComponent: '${key}'`)) && (await read('src/app/components/ppg-homepage.tsx')).includes('ppg-template-hero') && (await read('src/app/components/ppg-homepage.tsx')).includes('PpgTemplateServiceCatalogue'), 'The supplied template hero, full CMS service catalogue, editorial sections, mission/values, reasons and contact form are section-driven from Page Builder')
add('homepage collection selections map to MySQL record IDs', /recordId: record\.id/.test(await read('src/app/lib/ppg-site-content.ts')) && /selectedSet\.has\(String\(item\.recordId\)\)/.test(await read('src/app/components/ppg-homepage.tsx')), 'Page Builder selectedRecordIds are matched against the real MySQL IDs as well as stable slugs')
const homeRenderer = await read('src/app/components/ppg-homepage.tsx')
const siteContent = await read('src/app/lib/ppg-site-content.ts')
add('homepage News rail is rendered from published MySQL records', /getPublishedFeed\(\['news'\], safeLimit\(newsLimit\), '\/news'\)/.test(siteContent) && /case 'news': case 'stories': case 'newsFeed': return renderEditorialCollection/.test(homeRenderer) && /home-news-rail/.test(seed), 'Published News records render as editable, linked homepage cards; no placeholder news is invented')
add('homepage Case Studies gallery uses approved MySQL records', /getPublishedFeed\(\['success-story'\], safeLimit\(caseStudyLimit\), '\/community\/case-studies'\)/.test(siteContent) && /case 'successStories': return renderEditorialCollection/.test(homeRenderer) && /home-case-studies-gallery/.test(seed), 'Approved Case Studies with real CMS images render in the homepage gallery')
add('homepage collection migration upgrades earlier seed versions', /previousVersion >= 18/.test(seed) && /__ppgSeedVersion: 18/.test(seed), 'Existing installations receive the current supplied-template Page Builder synchronization on the next seed')
add('homepage section upgrades backfill blank canonical fields without overwriting saved copy', /function mergeSeedDefaults/.test(seed) && /function mergeHomepageSection/.test(seed) && /previousByComponent/.test(seed) && /consumedPreviousSections/.test(seed), 'Sections are matched by stable ID or component; blank canonical fields are restored while saved non-empty fields remain authoritative')
add('new landing collection sections default to their correct CMS collection', /news: 'news'/.test(await read('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx')) && /successStories: 'success-story'/.test(await read('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx')) && /enabled: isCollectionLanding/.test(await read('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx')), 'New News and Case Studies landing presets use the correct enabled content source')
add('office locations landing preset has a real CMS source and public renderer', /key: 'locations'/.test(componentPolicy) && /case 'locations': return renderLocations/.test(homeRenderer) && /Website Essentials/.test(await read('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx')) && /normalizeWebsiteEssentials/.test(homeRenderer), 'Office locations are editable through Website Essentials and rendered from verified location records; no placeholder location cards are invented')
add('default collection routes are limited to PPG-managed content', !/slug: '\/(?:business-profiles|partners|service-highlights|service-packages|products-services)'/.test(componentRegistry), 'Generated collection pages do not expose generic business-profile, health-service, loan or product templates')
add('published feed cards do not invent untitled or fallback summaries', !/Untitled/.test(await read('packages/cms-kit-site-content/src/content.ts')) && !/Read the latest information about/.test(await read('packages/cms-kit-site-content/src/content.ts')), 'Missing titles and summaries remain empty rather than being replaced by fabricated copy')
add('PPG homepage restores Archive(8) legacy section identities', /case 'services': case 'impactCards'/.test(homeRenderer) && /case 'sectors': case 'developmentAreas'/.test(homeRenderer) && /case 'why': return renderReasons/.test(homeRenderer) && /case 'missionVisionValues': return renderMissionVisionValues/.test(homeRenderer), 'Archive(8) service and sector aliases retain their PPG layouts while Mission, Vision & Values keeps its distinct Portfolio/manual renderer')
add('homepage contact email cards have a defined data source', /const emailEntries = emails\.map/.test(await read('src/app/components/ppg-homepage.tsx')) && /emailEntries\.map/.test(await read('src/app/components/ppg-homepage.tsx')), 'The restored contact UI builds its departmental email cards from the current CMS email list')
add('homepage seed upgrade preserves existing CMS edits and repairs empty home documents', /__ppgSeedVersion:\s*18/.test(seed) && /previousVersion >= 18 && !emptyManagedHome && !needsCoreUiRepair/.test(seed) && /emptyManagedHome\s*=/.test(seed) && /for \(const section of previousSections\)/.test(seed) && /mergedSections\.push\(section\)/.test(seed) && /mergedSections\.splice\(insertAt, 0/.test(seed) && /previousTitle/.test(seed), 'The v18 migration retains authored content and custom sections, inserts missing template sections, and repairs older homepage documents')
add('v18 restores visibility of all managed landing sections once', /const migratedStatus = previousVersion < 17 \? 'published'/.test(seed) && /status: migratedStatus/.test(seed) && /restoreManagedVisibility = previousVersion < 18/.test(seed) && /MANAGED_HOME_SECTION_IDS\.has\(text\(section\.sectionId\)\)/.test(seed) && /visible: true/.test(seed), 'A v17 or older homepage that displayed only its hero receives all managed template sections on the next seed; later CMS visibility edits remain intact')
add('legacy visa CTA edits survive the homepage layout restoration', /home-visa-feature-action/.test(seed) && /legacyVisaAction/.test(seed) && /visaFeature\.buttonConfig/.test(seed), 'The retired standalone visa CTA is migrated into the restored visa feature button instead of losing its edited label or destination')
add('legacy homepage with administrator-added sections is still detected for safe upgrade', /recognisedHomeSections/.test(seed) && /looksLikeLegacyHome/.test(seed) && /recognisedHomeSections \/ previousSections\.length >= 0\.6/.test(seed), 'An older generated homepage can be upgraded without dropping custom sections added before the migration')
const cmsHeader = await read('src/app/components/ppg-site-header.tsx')
add('CMS navigation supplies the complete dynamic header configuration', cmsHeader.includes('PpgSiteHeaderClient') && cmsHeader.includes('getNavigationTree') && !cmsHeader.includes('HeaderProps'), 'The shared server header maps the MySQL navigation tree and global brand settings into the responsive client header')
const templateUi = await read('src/app/components/template/ppg-template-ui.tsx')
const templateServices = await read('src/app/components/template/ppg-template-service-explorer.tsx')
const templateSections = await read('src/app/components/template/ppg-template-section-components.tsx')
const templateEvents = await read('src/app/components/template/ppg-template-events.ts')
add('new website template uses reusable UI, sections and typed action propagation', ['PpgTemplateAction', 'PpgTemplateCard', 'PpgTemplateIcon', 'PpgTemplateSectionHeading'].every((name) => templateUi.includes(`function ${name}`) || templateUi.includes(`const ${name}`)) && templateServices.includes('PpgServiceSelectionEvent') && templateServices.includes('onSelectionChange') && templateServices.includes('dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.serviceAction') && templateSections.includes('PpgFeatureSelectionEvent') && templateSections.includes('dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.featureAction') && ['ppg:service-selection', 'ppg:service-action', 'ppg:feature-selection', 'ppg:feature-action'].every((name) => templateEvents.includes(name)), 'Reusable controls and section components expose stable browser events for selection and navigation actions, as well as optional typed client callbacks')
const retiredStaticPageFiles = ['src/app/about/page.tsx', 'src/app/careers/page.tsx', 'src/app/contact/page.tsx', 'src/app/services/page.tsx', 'src/app/community/page.tsx']
const retiredStaticPagesAbsent = (await Promise.all(retiredStaticPageFiles.map(async (file) => { try { await read(file); return false } catch { return true } }))).every(Boolean)
const legacyEntryRedirects = (await read('src/app/pages/login/page.tsx')).includes("redirect('/admin/login')") && (await read('src/app/pages/dashboard/page.tsx')).includes("redirect('/admin')")
add('public page routes are CMS-only after the template migration', retiredStaticPagesAbsent && legacyEntryRedirects, 'Duplicate public page implementations are removed; login/dashboard bookmarks redirect to the retained CMS admin workspace')

const renderer = await read('src/app/components/ppg-cms-section-view.tsx')
const entityTypes = await read('packages/cms-kit-core/src/types/entityType.ts')
const sectionUnion = entityTypes.match(/export type Section\s*=([\s\S]*?)(?:\n\nexport type HeroStat)/)?.[1] || ''
const sectionTypes = [...new Set([...sectionUnion.matchAll(/type:\s*'([A-Za-z0-9_-]+)'/g)].map((match) => match[1]))]
const missingRenderers = sectionTypes.filter((type) => !renderer.includes(`section.type === '${type}'`))
add('every Page Builder section type has a public renderer', missingRenderers.length === 0, missingRenderers.length ? `Missing renderer for: ${missingRenderers.join(', ')}` : `${sectionTypes.length} section types rendered: ${sectionTypes.join(', ')}`)
add('generic custom sections render on the branded homepage', (await read('src/app/components/ppg-homepage.tsx')).includes('PpgCmsSectionView') && (await read('src/app/components/ppg-cms-page.tsx')).includes('PpgCmsSectionView'), 'Homepage-specific layouts retain their design while additional standard Page Builder sections use the shared renderer')
add('page banner visibility is CMS-controlled', /page\.showPageHero !== false/.test(await read('src/app/components/ppg-cms-page.tsx')) && /updateTop\('showPageHero'/.test(await read('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx')), 'Page Builder controls the standard title banner independently from section content')

const publicRouteRoot = path.join(root, 'src/app')
const pageFiles = []
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (['node_modules', '.next', '.turbo', 'dist', 'build'].includes(entry.name)) continue
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) await walk(full)
    else if (entry.name === 'page.tsx' || entry.name === 'page.jsx') pageFiles.push(full)
  }
}
await walk(publicRouteRoot)
const uncovered = []
for (const file of pageFiles) {
  const relative = path.relative(root, file).replaceAll(path.sep, '/')
  const source = await read(relative)
  const isAdmin = relative.startsWith('src/app/admin/')
  const isAuthOrDashboard = relative === 'src/app/pages/login/page.tsx' || relative === 'src/app/pages/dashboard/page.tsx'
  const isRedirect = /\b(?:permanentRedirect|redirect)\s*\(/.test(source)
  const hasCmsShell = source.includes('PpgPageShell')
  const hasDatabaseDetail = source.includes('getPublishedPage') || source.includes('getPublishedContentDetailPage')
  if (!isAdmin && !isAuthOrDashboard && !isRedirect && !hasCmsShell && !hasDatabaseDetail) uncovered.push(relative)
}
add('public route components are CMS-backed or redirects', uncovered.length === 0, uncovered.length ? `Uncovered page components: ${uncovered.join(', ')}` : `${pageFiles.length} route components scanned; admin/auth utility pages and redirects are excluded`)

const home = await read('src/app/page.tsx')
add('homepage has no legacy JSX composition fallback', home.includes("getPublishedPage('/')") && home.includes('PpgPageShell slug="/"') && !home.includes('getPpgSiteContent'), 'The public homepage requires the canonical MySQL Page Builder page')
const shell = await read('src/app/components/ppg-page-shell.tsx')
add('routed CMS pages fail closed when missing', shell.includes('if (slug && !cmsPage) notFound()'), 'A missing required Page Builder document does not silently fall back to static copy')

const settingsSchema = await read('packages/cms-kit-core/src/server/schema.ts')
const settingsMigration = await read('packages/cms-kit-core/migrations/0001_init.sql')
const migrationRunner = await read('scripts/migrate-cms.ts')
add('site settings have an auto-incrementing id for MySQL pipelines', /siteSettings = mysqlTable\('site_settings',[\s\S]*?id: id\(\)\.primaryKey\(\)/.test(settingsSchema) && /CREATE TABLE IF NOT EXISTS `site_settings` \([\s\S]*?`id` BIGINT NOT NULL AUTO_INCREMENT[\s\S]*?PRIMARY KEY \(`id`\)/.test(settingsMigration) && migrationRunner.includes('ensureSiteSettingsIdColumn(dbLifecycle.db)'), 'Fresh installs create site_settings.id and existing installations upgrade it before seed queries run')
add('database seed imports Page Builder without loading React admin UI', migrationRunner.includes("import('@cms-kit/page-builder/documents')") && !migrationRunner.includes("import('@cms-kit/page-builder')"), 'The seed imports the direct server-side document module and avoids plugin entrypoints that evaluate client components under the react-server condition')
add('primary navigation seed lookup is scoped to the active site', migrationRunner.includes('WHERE site_id = ${site.id} AND') && migrationRunner.includes("= 'primary'"), 'The PPG seed resolves its primary navigation group within the active site')

const appSourceFiles = []
async function walkSource(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (['node_modules', '.next', '.turbo', 'dist', 'build'].includes(entry.name)) continue
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) await walkSource(full)
    else if (/\.tsx?$/.test(entry.name)) appSourceFiles.push(full)
  }
}
await walkSource(path.join(root, 'src/app'))
const barrelImports = []
for (const file of appSourceFiles) {
  const relative = path.relative(root, file).replaceAll(path.sep, '/')
  const source = await read(relative)
  if (/from ['\"]@cms-kit\/page-builder['\"]/.test(source)) barrelImports.push(relative)
}
add('public server modules import Page Builder documents without loading admin UI', barrelImports.length === 0, barrelImports.length ? `Package-root imports remain in: ${barrelImports.join(', ')}` : 'All public app server modules use @cms-kit/page-builder/documents; the admin plugin remains registered separately in cms.config.ts')
add('homepage shell renders the exact Page Builder document queried by the route', (await read('src/app/page.tsx')).includes('PpgPageShell slug="/" page={page}') && (await read('src/app/components/ppg-page-shell.tsx')).includes('suppliedPage ? Promise.resolve(suppliedPage)'), 'The route passes the published MySQL homepage document into the shared page shell without a second potentially divergent read')


add('Archive(8) PPG landing sections remain rendered', /case 'services': case 'impactCards'/.test(homeRenderer) && /case 'sectors': case 'developmentAreas'/.test(homeRenderer) && /case 'why': return renderReasons/.test(homeRenderer) && /case 'missionVisionValues': return renderMissionVisionValues/.test(homeRenderer), 'Legacy PPG section identities use their matching restored service, sector, reasons and Portfolio/manual mission renderers')
add('Archive(8) homepage sections are normalized instead of discarded', /legacyHomeComponentAliases/.test(seed) && /impactCards:\s*'services'/.test(seed) && /developmentAreas:\s*'sectors'/.test(seed) && /wasPortfolioMvv/.test(seed) && /homeComponent: 'missionVisionValues'/.test(seed) && !/missionVisionValues:\s*'why'/.test(seed) && /retiredTemplateComponents\s*=\s*new Set\(\['donate'\]\)/.test(seed), 'Service/sector aliases are normalized, Mission/Vision data is kept distinct, and only the unsupported donation landing preset is retired')

const mediaSchema = await read('packages/cms-kit-core/src/server/schema.ts')
const mediaMigration = await read('packages/cms-kit-core/migrations/0002_mysql_blob_media.sql')
const mediaUpload = await read('packages/cms-kit-core/src/api/admin-media-upload.ts')
const mediaRead = await read('packages/cms-kit-core/src/api/media-id.ts')
const resumeUpload = await read('packages/cms-kit-recruitment/src/api/jobs-resume.ts')
const corePackage = JSON.parse(await read('packages/cms-kit-core/package.json'))
const activeSiteResolver = await read('packages/cms-kit-core/src/server/activeSite.ts')
add('active site resolver is provided by CMS core for media and collection APIs', activeSiteResolver.includes('export async function getActiveCmsSiteId()') && activeSiteResolver.includes('INSERT INTO cms_sites') && activeSiteResolver.includes('SELECT id FROM cms_sites WHERE site_key') && activeSiteResolver.includes('Number.isSafeInteger(siteId)'), 'Media endpoints and PPG collection APIs resolve the deployment site from MySQL instead of hard-coded IDs')
add('CMS image and document binaries are stored in MySQL LONGBLOB', /mediaBlobs\s*=\s*mysqlTable\('media_blobs'/.test(mediaSchema) && /longblob\('blob_data'\)/.test(mediaSchema) && /LONGBLOB NOT NULL/.test(mediaMigration), 'The new media_blobs table stores bytes separately from media metadata')
add('Admin media upload writes binary content to MySQL', mediaUpload.includes('db.insert(mediaBlobs)') && mediaUpload.includes('MYSQL_MEDIA_STORAGE') && !mediaUpload.includes('@aws-sdk'), 'Images and public documents are inserted into media_items and media_blobs without object-storage credentials')
add('Media retrieval streams MySQL bytes with access controls', mediaRead.includes('db.select({ data: mediaBlobs.blobData') && mediaRead.includes('getActiveCmsSiteId') && mediaRead.includes('getAdminSession'), 'Public media is served from MySQL; private documents require an authenticated CMS editor')
add('Applicant resumes use private MySQL media storage', resumeUpload.includes('db.insert(mediaBlobs)') && resumeUpload.includes('isPublic: false') && resumeUpload.includes('MYSQL_MEDIA_STORAGE'), 'Resume binaries remain private and are stored in the same MySQL blob table')
add('CMS core no longer depends on AWS object-storage packages', !('@aws-sdk/client-s3' in (corePackage.dependencies || {})) && !('@aws-sdk/s3-request-presigner' in (corePackage.dependencies || {})), 'No AWS SDK dependency or AWS key is needed for CMS media uploads')

console.log('\nPPG CMS route audit')
for (const check of checks) console.log(`${check.ok ? 'PASS' : 'FAIL'}  ${check.name} — ${check.detail}`)
console.log(`\nResult: ${checks.filter((check) => check.ok).length}/${checks.length} checks passed.`)
if (failures.length) {
  console.error('\nAudit failures:\n' + failures.map((failure) => `- ${failure}`).join('\n'))
  process.exitCode = 1
}
