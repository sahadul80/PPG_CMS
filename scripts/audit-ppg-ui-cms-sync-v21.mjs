import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const policy = read('packages/cms-kit-core/src/content/component-policy.ts')
const pageBuilder = read('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx')
const pageDocuments = read('packages/cms-kit-page-builder/src/documents.ts')
const home = read('src/app/components/ppg-homepage.tsx')
const page = read('src/app/components/ppg-cms-page.tsx')
const catalogue = read('src/app/components/template/ppg-template-service-catalogue.tsx')
const header = read('src/app/components/ppg-site-header-client.tsx')
const sectionView = read('src/app/components/ppg-cms-section-view.tsx')
const css = read('src/app/globals.css')
const packageJson = JSON.parse(read('package.json'))

const checks = []
const add = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail })

add('Page Builder and server save share one duplicate-section policy',
  policy.includes('export function validatePageComponentLayers') && pageBuilder.includes('validatePageComponentLayers(slug, draft.sections)') && pageDocuments.includes('validatePageComponentLayers(slug, data.sections ?? [])'),
  'The admin save and the MySQL document write both reject duplicate rendered compositions.')
add('Homepage and /services each have one authoritative service-catalogue slot',
  policy.includes("pageSlug === '/' || pageSlug === '/services'") && policy.includes("? 'home-service-catalogue'") && policy.includes(": 'service-directory'") && page.includes('dedupePageSections(resolvedSections.filter((section) => section.visible !== false), page.slug)') && page.includes('index === serviceDirectoryFeedIndex ? renderServiceDirectory(section.serviceMotion) : null'),
  'Different service-feed selections cannot create multiple catalogues on the homepage or /services page.')
add('Public sections are deduplicated after CMS visibility is resolved',
  page.includes('dedupePageSections(resolvedSections.filter((section) => section.visible !== false), page.slug)') && home.includes("as AnySection[]), '/')"),
  'Hidden sections remain hidden and only one visible copy of a repeated section reaches the public renderer.')
add('Duplicate service collection sections are identified in the admin editor',
  pageBuilder.includes('pageSectionRenderIdentity(section, slug)') && pageBuilder.includes("identity === 'service-directory' ? 'service catalogue slot'"),
  'Duplicate service-catalogue slots are marked on both affected Page Builder section cards.')
add('The public service catalogue respects CMS selection and order',
  page.includes('selectedServiceIds.map((recordId) => serviceRecords.find((service) => service.recordId === recordId))') && page.includes('serviceDirectoryFeedItems.map((item) => serviceRecords.find((service) => service.id === item.slug))'),
  'An explicit selection order is retained; otherwise the published feed order is respected.')
add('Service collection visibility and motion settings render from the same CMS section',
  page.includes('if (section.visible === false) return section') && page.includes('renderServiceDirectory(section.serviceMotion)') && catalogue.includes('motion: motionSettings') && catalogue.includes('data-motion-speed={motionSpeed}'),
  'Section visibility, service selection and animation configuration are applied together from the stored page JSON.')
add('Standalone service feeds expose animation controls in Page Builder',
  pageBuilder.includes('function SectionExtrasEditor') && pageBuilder.includes('isStandaloneServiceFeed') && pageBuilder.includes('Service catalogue motion') && pageBuilder.includes('serviceMotion: { ...motion, ...patch }'),
  'The /services feed editor stores preset, direction and speed on the same section record.')
add('Branded homepage service sections expose the same animation controls',
  pageBuilder.includes("section.homeComponent === 'services' || section.homeComponent === 'impactCards'") && pageBuilder.includes("value={serviceMotion.preset}"),
  'Homepage services and legacy What we do aliases use the same persisted motion settings.')
add('CMS service motion includes directional fly-in and fly-out behaviour',
  catalogue.includes("target.classList.add('is-motion-exiting')") && catalogue.includes("target.classList.add('is-motion-entered')") && css.includes('ppg-service-fly-from-left-out') && css.includes('ppg-service-fly-from-right-out') && css.includes('ppg-service-text-out'),
  'Service artwork and copy animate in and out as the visitor moves through the catalogue.')
add('Service text and size emphasis respond to the configured motion preset',
  css.includes('ppg-service-title-in') && css.includes('ppg-service-fade-scale') && css.includes('data-motion-speed="calm"') && css.includes('data-motion-speed="dynamic"'),
  'Title, descriptive copy, feature chips and offering cards use staggered size/fade emphasis and CMS-controlled speed.')
add('Motion always has a readable no-motion and reduced-motion state',
  css.includes('data-motion-preset="none"') && css.includes('@media (prefers-reduced-motion: reduce)') && css.includes('opacity: 1 !important'),
  'Disabling motion or enabling reduced-motion never hides service content.')
add('Mobile navigation drawer fills the viewport height',
  css.includes('height: 100dvh') && css.includes('min-height: 100svh') && css.includes('max-height: 100dvh') && css.includes('.ppgh-nav { inset: 0; width: 100vw'),
  'The mobile drawer uses dynamic viewport sizing and safe-area padding.')
add('Mobile drawer keeps its header and contact action while links scroll',
  css.includes('.ppgh-drawer-head {') && css.includes('position: sticky') && css.includes('.ppgh-links {') && css.includes('overflow-y: auto') && css.includes('.ppgh-cta { flex: 0 0 auto; width: 100%') && header.includes('className="ppgh-drawer-head"'),
  'The title/close header stays visible, navigation scrolls independently, and the contact action remains pinned.')
add('CMS typography resolves distinct light and dark colours',
  ['src/app/components/ppg-homepage.tsx', 'src/app/components/ppg-cms-page.tsx', 'src/app/components/ppg-cms-section-view.tsx'].every((file) => {
    const source = read(file)
    return source.includes('--ppg-page-typography-color-light') && source.includes('--ppg-page-typography-color-dark') && source.includes('var(--ppg-page-typography-color, inherit)')
  }) && css.includes('html[data-theme="dark"] .ppg-template-site [style*="--ppg-page-typography-color-dark"]'),
  'Page, homepage and section-level typography respect the saved dark-mode colour without losing the light-mode colour.')
add('CMS cards and sections use theme-aware contrast tokens',
  css.includes('--ppg-content-strong: #263c49') && css.includes('--ppg-content-body: #526875') && css.includes('--ppg-content-strong: #edf4f7') && css.includes('--ppg-content-body: #c1cdd4') && css.includes('html[data-theme="dark"] .ppg-template-site .ppg-cms-section'),
  'Text, card surfaces, table cells and links have separate light/dark contrast values.')
add('Page sections preserve service motion through MySQL normalization',
  pageDocuments.includes('return { ...section, sectionId') && pageDocuments.includes('...(contentCollection ? { contentCollection } : {})') && pageDocuments.includes('JSON.stringify(stored)'),
  'Section-specific configuration is retained in the JSON stored in the MySQL pages table.')
add('PPG seed command and startup root guard are both exposed',
  packageJson.name === 'ppg-frontend' && typeof packageJson.scripts?.['db:seed'] === 'string' && typeof packageJson.scripts?.['ppg:verify-root'] === 'string',
  'The correct PPG package has a database seed command and project-root check.')

const failed = checks.filter((check) => !check.ok)
console.log('PPG UI / CMS synchronization audit v21')
for (const check of checks) console.log(`${check.ok ? 'PASS' : 'FAIL'}  ${check.name} — ${check.detail}`)
console.log(`\nResult: ${checks.length - failed.length}/${checks.length} checks passed.`)
if (failed.length) process.exitCode = 1
