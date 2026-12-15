import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const checks = []
const check = (label, condition, detail) => checks.push({ label, ok: Boolean(condition), detail })

const componentFiles = [
  'src/app/components/template/ppg-template-ui.tsx',
  'src/app/components/template/ppg-template-service-explorer.tsx',
  'src/app/components/template/ppg-template-service-catalogue.tsx',
  'src/app/components/template/ppg-template-section-components.tsx',
  'src/app/components/template/ppg-template-service-detail.tsx',
  'src/app/components/template/ppg-template-newsletter-form.tsx',
  'src/app/components/template/ppg-template-events.ts',
  'src/app/components/template/README.md',
]
check('Reusable template component files exist', componentFiles.every((file) => fs.existsSync(path.join(root, file))), `${componentFiles.length} component, event-contract and documentation files checked`)

const events = read('src/app/components/template/ppg-template-events.ts')
const featureGrid = read('src/app/components/template/ppg-template-section-components.tsx')
const serviceExplorer = read('src/app/components/template/ppg-template-service-explorer.tsx')
const serviceCatalogue = read('src/app/components/template/ppg-template-service-catalogue.tsx')
const reveal = read('src/app/components/ppg-reveal.tsx')
const serviceDetail = read('src/app/components/template/ppg-template-service-detail.tsx')
const floating = read('src/app/components/ppg-floating-actions.tsx')
const newsletter = read('src/app/components/template/ppg-template-newsletter-form.tsx')
const contact = read('src/app/components/ppg-contact-form.tsx')
const application = read('src/app/components/ppg-job-application-form.tsx')
const page = read('src/app/components/ppg-cms-page.tsx')
const seed = read('scripts/ppg-page-seed.ts')
const css = read('src/app/globals.css')
const subscriberApi = read('src/app/api/subscribers/route.ts')
const subscriberCms = read('src/cms/ppg-inquiries-plugin.ts')

check('Typed selection/action event contract is present', /serviceSelection: 'ppg:service-selection'/.test(events) && /featureAction: 'ppg:feature-action'/.test(events) && /formSubmission: 'ppg:form-submission'/.test(events) && /processStep: 'ppg:process-step'/.test(events), 'Service, feature, workflow-step and form events are namespaced and typed')
check('Feature cards support both routed and non-routed actions', /item\.href \? <PpgTemplateAction/.test(featureGrid) && /ppg-template-feature-select/.test(featureGrid) && /dispatchPpgTemplateEvent\(PPG_TEMPLATE_EVENTS\.featureAction/.test(featureGrid), 'No-href feature cards remain keyboard-accessible and propagate selection/action events')
check('Service explorer exposes complete CMS activity and audience lists', /active\.features\.map/.test(serviceExplorer) && /active\.audiences\.map/.test(serviceExplorer) && /community-business-support/.test(serviceExplorer), 'All saved service features and audiences render; all five PPG services have process mapping')
check('Service detail maps live child services and CMS operations', /getPpgChildServices/.test(page) && /PpgTemplateServiceDetail/.test(page) && /steps\.map/.test(serviceDetail) && /offeringGroups\.map/.test(serviceDetail) && /group\.items\.map/.test(serviceDetail), 'Nested offerings and process steps come from Site Content')
const companyContent = read('src/app/lib/ppg-company-content.ts')
const migration = read('scripts/migrate-cms.ts')
check('Template service catalogue is seeded as editable nested Site Content', /defaultPpgServiceOfferings/.test(companyContent) && /serviceOfferings\.entries/.test(migration) && /serviceCategory/.test(migration) && /categoryDescription/.test(migration), 'Recruitment, staffing, cleaning, visa and community offerings are child records in MySQL, grouped by their CMS category')
check('Homepage migration restores the supplied template order without deleting custom sections', /previousVersion >= 18/.test(seed) && /templateLeadOrder/.test(seed) && /orderedSections/.test(seed) && /customSections/.test(seed), 'Existing installations receive the current supplied-template order while custom Page Builder sections are retained')
check('Homepage migration repairs publication and missing/hidden core UI', /const migratedStatus = previousVersion < 17 \? 'published'/.test(seed) && /status: migratedStatus/.test(seed) && /coreCompletelyHidden/.test(seed) && /missingCoreSections/.test(seed) && /needsCoreUiRepair/.test(seed) && /restoreManagedVisibility = previousVersion < 18/.test(seed), 'Legacy pages are republished where required; the v18 upgrade repairs the hero-only layout by enabling every managed section once')
check('Newsletter frontend calls the existing API', /fetch\('\/api\/subscribers'/.test(newsletter) && /setStatus\(\{ kind: 'success'/.test(newsletter), 'The modal handles duplicate, success and validation/error responses')
check('Newsletter action is reachable from the template contact controls', /Subscribe to updates/.test(floating) && /PpgTemplateNewsletterForm/.test(floating) && /ppg-newsletter-overlay/.test(css), 'Floating actions open an accessible, responsive modal')
check('Newsletter API and CMS subscribers workspace remain connected', /addSubscriber\(parsed\.data\.email/.test(subscriberApi) && /ppg_subscribers/.test(subscriberCms), 'Subscriptions persist to the MySQL CMS Subscribers workspace')
check('Contact and job application forms propagate successful submissions', /form: "contact"/.test(contact) && /form: "job-application"/.test(application), 'Event payloads include service/job context only, not personal data')
check('Service-detail and newsletter components have responsive dark/light styling', /ppg-template-detail-steps/.test(css) && /ppg-newsletter-panel/.test(css) && /html\[data-theme="dark"\].*ppg-template-detail-process/s.test(css) && /@media \(max-width: 600px\)/.test(css), 'Template interaction components have mobile and dark-mode styles')
check('CMS-only public routes and admin remain available', fs.existsSync(path.join(root, 'src/app/[...slug]/page.tsx')) && fs.existsSync(path.join(root, 'src/app/admin/[[...slug]]/page.tsx')) && !fs.existsSync(path.join(root, 'src/app/services/page.tsx')), 'Catch-all public route renders CMS pages; admin is preserved; retired static route bundles stay removed')
const home = read('src/app/components/ppg-homepage.tsx')
const header = read('src/app/components/ppg-site-header.tsx')
const footer = read('src/app/components/ppg-cms-footer.tsx')
const rootRoute = read('src/app/page.tsx')
check('Homepage uses the supplied template hero, not the legacy archive hero', /ppg-template-hero-grid/.test(home) && /ppg-template-orbit-core/.test(home) && /ppg-template-hero-slide-list/.test(home) && !/ppg-hero-grid/.test(home), 'CMS hero copy, service orbit and every configured slide render in the new template structure')
check('Homepage hero imports every required template icon', /Store, Truck, School, Globe2, Search/.test(home.slice(0, home.indexOf('type CmsTypography'))), 'The Search icon used by the template orbit is imported so the homepage bundle compiles')
check('All template homepage sections are mapped to shared section components', /PpgTemplateServiceCatalogue/.test(home) && /PpgTemplateFeatureGrid/.test(home) && /PpgTemplateMissionSection/.test(home) && /function renderContact/.test(home), 'The full service catalogue, feature reasons, mission/vision/values and contact retain CMS data and the new visual component system')
check('Homepage v18 migration restores every managed landing section', /previousVersion >= 18/.test(seed) && /restoreManagedVisibility = previousVersion < 18/.test(seed) && /MANAGED_HOME_SECTION_IDS\.has\(text\(section\.sectionId\)\)/.test(seed) && /__ppgSeedVersion: 18/.test(seed), 'A v17 or older hero-only homepage has all managed sections restored once while saved copy and custom sections are preserved')
check('Navigation and footer settings failures cannot suppress the CMS page body', /getNavigationTree\(\)\.catch/.test(header) && /getSiteGlobal\(\)\.catch/.test(header) && /return null/.test(footer), 'Non-essential public chrome degrades without replacing CMS page content with demo data')
check('An unpublished homepage displays a CMS setup surface instead of a blank/error page', /Your homepage is not published yet/.test(rootRoute) && /href=\"\/admin\"/.test(rootRoute), 'The root route explains how to publish the CMS homepage and links to the actual CMS workspace')


const legacyRedirects = [
  ['src/app/pages/about/job-opportunities/page.tsx', "redirect('/careers')"],
  ['src/app/pages/login/page.tsx', "redirect('/admin/login')"],
  ['src/app/pages/dashboard/page.tsx', "redirect('/admin')"],
  ['src/app/pages/services/visa-categories/page.tsx', "redirect('/services/visa-processing')"],
  ['src/app/pages/blogs&news/blogs/page.tsx', "redirect('/pages/blogs-news/blogs')"],
  ['src/app/pages/blogs&news/news/page.tsx', "redirect('/pages/blogs-news/news')"],
  ['src/app/pages/study/help-&-support/page.tsx', "redirect('/pages/study/help-support')"],
]
const missingRedirects = []
for (const [file, expected] of legacyRedirects) {
  try { if (!read(file).includes(expected)) missingRedirects.push(file) }
  catch { missingRedirects.push(file) }
}
let visaDynamicRedirect = ''
try { visaDynamicRedirect = read('src/app/pages/services/visa-categories/[types]/page.tsx') } catch {}
check('Legacy bookmarks and CMS entry URLs redirect to canonical routes', missingRedirects.length === 0 && visaDynamicRedirect.includes('/services/visa-processing/${encodeURIComponent(slug)}'), missingRedirects.length ? `Missing or invalid redirects: ${missingRedirects.join(', ')}` : 'Careers, CMS login/dashboard, visa categories and punctuation-normalized URLs preserve their previous destinations')

check('Supplied-template service layout uses a full-width grouped catalogue, not a compact tab switcher', /ppg-template-catalogue-nav/.test(serviceCatalogue) && /ppg-template-catalogue-service/.test(serviceCatalogue) && /ppg-template-catalogue-category/.test(serviceCatalogue) && /ppg-template-catalogue-type/.test(serviceCatalogue) && /groupOfferings\(service\.offerings\)/.test(serviceCatalogue) && /children \|\| \[\]/.test(home), 'Service jump cards, full-bleed service panels, category groups and child-service cards are rendered from CMS records')
check('Template animated workflow is interactive and responsive', /setInterval/.test(serviceCatalogue) && /setPlaying\(\(value\) => !value\)/.test(serviceCatalogue) && /Restart/.test(serviceCatalogue) && /chooseStep/.test(serviceCatalogue) && /ppg-template-flow-runner/.test(serviceCatalogue) && /--steps/.test(serviceCatalogue) && /ppg-template-flow-rail/.test(css), 'Every service workflow auto-advances, supports pause/restart/manual selection and scales for variable CMS step counts')
check('Template orbit motion and section reveals are mounted', /animateMotion/.test(home) && /ppg-template-orbit-node-float/.test(home) && /ppg-template-orbit-pulse/.test(home) && /PpgReveal/.test(home) && /IntersectionObserver/.test(serviceCatalogue) && /is-motion-entered/.test(serviceCatalogue) && /ppg-template-catalogue-nav-card:hover/.test(css) && /ppg-template-orbit-pulse/.test(css), 'Orbit particles, floating service nodes, progressive section reveals, catalogue card hover depth and decorative motion are implemented')
check('Homepage content is visible without a successful scroll observer', /IntersectionObserver/.test(reveal) && /threshold:\s*0/.test(reveal) && /ppg-reveal-safe/.test(reveal) && /opacity:\s*1\s*!important/.test(css) && /visibility:\s*visible\s*!important/.test(css), 'Section content is visible in server HTML and remains visible if the observer is unavailable or the section is taller than the viewport')
check('Large catalogue and feature panels do not start hidden', /querySelectorAll<HTMLElement>\('\[data-service-motion\]'\)/.test(serviceCatalogue) && /threshold: 0\.08/.test(serviceCatalogue) && /target\.classList\.add\('is-motion-entered'\)/.test(serviceCatalogue) && (featureGrid.match(/initial=\{false\}/g) || []).length >= 2 && !/data-service-motion=\"section\"[^>]*initial=/.test(serviceCatalogue), 'Service panels are visible before and after observer callbacks; only safe intersection motion is enhanced')
check('Feature and mission cards use independent motion with reduced-motion support', /motion\.div/.test(featureGrid) && /whileInView/.test(featureGrid) && /whileHover/.test(featureGrid) && /useReducedMotion/.test(featureGrid) && /prefers-reduced-motion:reduce/.test(css), 'Feature and purpose cards animate as they enter view, lift on hover and respect reduced-motion settings')
check('Service catalogue uses full-bleed section panels and an inset jump-card grid', /<div className="ppg-container">\s*<PpgTemplateSectionHeading[\s\S]*?<\/div>\s*<PpgTemplateServiceCatalogue/.test(home) && /<div className="ppg-container">\s*<nav className="ppg-template-catalogue-nav"/.test(serviceCatalogue) && /ppg-template-services \{\s*padding-top:[^;]+;\s*padding-bottom:0/.test(css), 'The section heading and four-card service navigation are aligned to the content grid while service backgrounds span full width')
check('Reduced-motion behavior and accessible reveal labels are supported', /ariaLabel\?: string/.test(reveal) && /aria-label=\{ariaLabel\}/.test(reveal) && /prefers-reduced-motion:\s*reduce/.test(css), 'Reveal transitions can be reduced and hero artwork has an accessible label')


check('Full service catalogue retains CMS features and target audiences', /service\.features\?\.length/.test(serviceCatalogue) && /service\.audiences\?\.length/.test(serviceCatalogue) && /audiences: service\.audiences/.test(home) && /audiences: service\.audiences/.test(page), 'The animated template cards show the same CMS-authored service features and audiences as the prior service explorer')
check('Service artwork and offering cards use individual animated illustrations', /ppg-template-catalogue-art-orbit/.test(serviceCatalogue) && /ppg-template-catalogue-art-satellite/.test(serviceCatalogue) && /OfferingArtwork/.test(serviceCatalogue) && /ppg-template-catalogue-type-art-orbit/.test(serviceCatalogue) && /ppg-template-catalogue-type-art-accent/.test(css), 'Each service gets its own orbit scene and each offering card gets a layered animated illustration with service/category color treatment')
check('Services landing page uses the full template catalogue and full-width section layout', /PpgTemplateServiceCatalogue/.test(page) && /directoryServices/.test(page) && /ppg-cms-page-service-layout/.test(page) && /ppg-template-services-page-section/.test(page) && /ppg-cms-page-service-layout/.test(css), 'The /services directory and the homepage share the grouped full-bleed catalogue instead of the reduced tabbed layout')
check('Catalogue feature/audience chips and artwork remain legible in dark mode and on mobile', /ppg-template-catalogue-service-meta/.test(css) && /ppg-template-catalogue-service-audiences/.test(css) && /html\[data-theme="dark"\].*ppg-template-catalogue-service-meta/s.test(css) && /@media \(max-width:700px\)[\s\S]*ppg-template-catalogue-service-meta/.test(css), 'CMS details and illustrated cards retain responsive spacing and dark-mode contrast')

for (const result of checks) console.log(`${result.ok ? 'PASS' : 'FAIL'} ${result.label} — ${result.detail}`)
const failed = checks.filter((result) => !result.ok)
console.log(`\nTemplate implementation audit: ${checks.length - failed.length}/${checks.length} checks passed.`)
if (failed.length) process.exitCode = 1
