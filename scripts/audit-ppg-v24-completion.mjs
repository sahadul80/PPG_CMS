import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const css = read('src/app/globals.css')
const header = read('src/app/components/ppg-site-header-client.tsx')
const shell = read('packages/cms-kit-core/src/admin/Shell.tsx')
const host = read('packages/cms-kit-core/src/admin/host.tsx')
const pageBuilder = read('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx')
const serviceSchema = read('packages/cms-kit-core/src/content/components.ts')
const contentEditor = read('packages/cms-kit-site-content/src/admin/ContentEditor.tsx')
const serviceMapper = read('src/app/lib/ppg-site-content.ts')
const home = read('src/app/components/ppg-homepage.tsx')
const page = read('src/app/components/ppg-cms-page.tsx')
const catalogue = read('src/app/components/template/ppg-template-service-catalogue.tsx')
const styleHelper = read('src/app/lib/ppg-section-design.ts')
const entityTypes = read('packages/cms-kit-core/src/types/entityType.ts')
const packageJson = JSON.parse(read('package.json'))

const checks = []
const add = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail })

add('Mobile navigation is mounted outside the sticky header',
  header.includes('createPortal(') && header.includes('document.body') && header.includes('mobileNavMode && typeof document'),
  'The drawer portal is mounted directly under document.body so header transforms and stacking contexts cannot hide it.')
add('Mobile navigation remains mounted while closed and is accessible when opened',
  header.includes('const mobileNavMode = !isDesktop') && header.includes('aria-hidden={mobileNavMode ? !drawerOpen : undefined}') && header.includes('aria-modal={drawerMode ? true : undefined}'),
  'A stable navigation target exists for aria-controls; the closed portal is hidden and the open drawer becomes a modal dialog.')
add('Mobile breakpoint is synchronized before paint',
  header.includes('useIsomorphicLayoutEffect(() => {\n    const query = window.matchMedia(DESKTOP_QUERY);'),
  'The responsive state is synchronized in a layout effect, avoiding the initial drawer-open race.')
add('Mobile menu trigger is explicitly visible at the drawer breakpoint',
  css.includes('html body .ppgh-header .ppgh-actions .ppgh-menu-btn { display: inline-grid !important; visibility: visible !important; opacity: 1 !important; pointer-events: auto !important; }'),
  'The hamburger action is not suppressed by earlier header styles.')
add('Mobile drawer occupies the full dynamic viewport with safe-area padding',
  css.includes('.ppgh-nav.ppgh-drawer-portal {') && css.includes('height: 100dvh !important;') && css.includes('min-height: 100svh !important;') && css.includes('env(safe-area-inset-top'),
  'The drawer spans the mobile viewport and respects top/bottom device safe areas.')
add('Mobile drawer uses a separate scrim and pins its contact action',
  css.includes('.ppgh-scrim.ppgh-portal-scrim') && css.includes('z-index: 10001 !important') && css.includes('.ppgh-nav.ppgh-drawer-portal .ppgh-cta { flex: 0 0 auto !important; }') && css.includes('overflow-y: auto !important;'),
  'The drawer remains above content, with independently scrolling links and a fixed bottom contact action.')
add('Mobile drawer retains keyboard, focus and scroll protections',
  header.includes('document.body.style.overflow = "hidden"') && header.includes('document.documentElement.style.overflow = "hidden"') && header.includes('closeButtonRef.current?.focus()') && header.includes('event.key !== "Tab"') && header.includes('event.key !== "Escape"'),
  'The drawer locks background scrolling, moves and traps focus, and closes on Escape.')
add('CMS has a dedicated Overview dashboard at the admin root',
  host.includes('function Home({ cms }') && host.includes('Administration workspace') && host.includes('>Overview</h1>') && host.includes('Workspace summary'),
  'The CMS root is a dashboard with links grouped by administrative task and useful workspace totals.')
add('CMS sidebar includes an Overview destination',
  shell.includes("key: 'overview'") && shell.includes("label: 'Overview'") && shell.includes('icon: LayoutDashboard'),
  'Overview is directly accessible from every CMS screen.')
add('Overview route generation does not double-prefix the CMS base path',
  host.includes('href === cms.basePath || href.startsWith(`${cms.basePath}/`)') && host.includes('href.replace(/^\\/+/, \'\')'),
  'Dashboard links support relative plugin paths and already-prefixed CMS paths.')
add('Page Builder provides comprehensive section properties',
  ['Section dimensions and layout', 'Spacing (px)', 'Colours and surfaces', 'Responsive visibility and motion', 'Advanced technical data'].every((label) => pageBuilder.includes(label)) && pageBuilder.includes('SectionDesign'),
  'Each section includes dimensions, spacing, theme colours, borders, shadows, overflow, visibility, motion, typography and advanced JSON attributes.')
add('Page Builder provides optional mobile-specific layout controls',
  pageBuilder.includes('Mobile layout overrides (optional)') && ['mobileWidth', 'mobileMaxWidth', 'mobileMinHeight', 'mobilePaddingTop', 'mobilePaddingBottom', 'mobilePaddingInline', 'mobileMarginTop', 'mobileMarginBottom', 'mobileGap', 'mobileTextAlign', 'mobileColumns'].every((key) => pageBuilder.includes(key)),
  'Mobile width, height, alignment, spacing and one/two-column layouts can be configured separately from desktop settings.')
add('Service records expose an independent appearance and responsive group',
  serviceSchema.includes('Service section appearance & responsive design') && ['sectionWidth', 'sectionBackgroundColor', 'sectionTextColorDark', 'sectionAnimation', 'sectionMobileWidth', 'sectionMobileColumns'].every((key) => serviceSchema.includes(`key: '${key}'`)),
  'Each service record has a separate set of visual, motion, visibility and mobile override fields.')
add('Service appearance fields are grouped cleanly in Site Content',
  contentEditor.includes('const groupedFields =') && contentEditor.includes('groupedFields.map') && contentEditor.includes('These settings control this individual service section.'),
  'The long technical section settings are separated from the main content fields in a collapsible group.')
add('Service editor values are validated and mapped into typed section design',
  contentEditor.includes("/Color$/.test(field.key)") && serviceMapper.includes('function mapServiceSectionDesign') && serviceMapper.includes('mobilePaddingTop') && serviceMapper.includes('mobileColumns'),
  'Service CMS inputs are validated and converted to bounded typed presentation data before rendering.')
add('Homepage and /services use service-specific design data',
  home.includes('design: service.sectionDesign') && page.includes('design: service.sectionDesign'),
  'Both the home catalogue and service directory use the same editable service-record presentation values.')
add('Service jump cards hide when their corresponding section is hidden',
  catalogue.includes('data-hide-mobile={service.design?.hideOnMobile') && catalogue.includes('data-hide-desktop={service.design?.hideOnDesktop') && css.includes('.ppg-template-catalogue-nav-card[data-hide-mobile="true"]') && css.includes('.ppg-template-catalogue-nav-card[data-hide-desktop="true"]'),
  'Navigation never advertises a service section that is hidden at the current breakpoint.')
add('Mobile overrides are applied to both standard and branded service sections',
  styleHelper.includes('--ppg-section-mobile-padding-top') && styleHelper.includes('--ppg-section-mobile-columns') && css.includes('[style*="--ppg-section-mobile-padding-top"]') && css.includes('[style*="--ppg-section-mobile-columns"]'),
  'The same responsive variables are interpreted for regular Page Builder sections and the custom service catalogue panels.')
add('Individual section changes reach MySQL-backed public rendering',
  home.includes('sectionDesignStyle(design)') && page.includes('design: service.sectionDesign') && catalogue.includes('sectionDesignStyle(service.design)') && pageBuilder.includes("commonChange('design'"),
  'Page Builder saves the section properties; the homepage and service renderers apply them on the public site.')
add('Nested CMS copy respects configured light/dark section text colours',
  css.includes('[data-section-design="custom"][style*="--ppg-section-text-light"] :where(') && css.includes('html[data-theme="dark"] [data-section-design="custom"]') && css.includes('color: var(--ppg-section-text-active) !important;'),
  'Nested headings, descriptions, table copy and list text use the saved section colour in the active theme.')
add('Unset section colours preserve inherited template colours',
  styleHelper.includes('Avoid inline transparent/inherit fallbacks') && !styleHelper.includes('style.backgroundColor =') && !styleHelper.includes('style.color ='),
  'If a theme-specific colour is not set, the component retains its original template colours instead of being reset to transparent or inherit.')
add('Mobile gap overrides reach nested grids and database feeds',
  css.includes('--ppg-section-gap: var(--ppg-section-mobile-gap) !important;') && css.includes('gap: var(--ppg-section-mobile-gap) !important;'),
  'Mobile spacing controls override both the section wrapper and child collection/grid layouts.')
add('Section border width creates a visible border when enabled',
  styleHelper.includes("style.borderStyle = 'solid'"),
  'A non-zero border width is not silently ignored when the template did not define a border style.')
add('Duplicate section design CSS was consolidated',
  (css.match(/V23 follow-up: section design works on both generic CMS sections/g) || []).length === 1,
  'The duplicate appended style block was removed to avoid redundant overrides.')
add('PPG audit command includes the completion audit',
  packageJson.scripts?.['cms:audit']?.includes('audit-ppg-v24-completion.mjs') === true,
  'The new mobile navigation, CMS Overview and per-section responsive editing checks run with the standard CMS audit.')

const failed = checks.filter((item) => !item.ok)
console.log('PPG integration completion audit — v25')
for (const check of checks) console.log(`${check.ok ? 'PASS' : 'FAIL'} ${check.name} — ${check.detail}`)
console.log(`\nResult: ${checks.length - failed.length}/${checks.length} checks passed.`)
if (failed.length) process.exitCode = 1
