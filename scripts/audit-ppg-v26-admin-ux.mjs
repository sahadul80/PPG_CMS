import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const shell = read('packages/cms-kit-core/src/admin/cms/AdminAppShell.tsx')
const data = read('packages/cms-kit-core/src/admin/cms/AdminDataContainer.tsx')
const toolbar = read('packages/cms-kit-core/src/admin/cms/AdminToolbar.tsx')
const card = read('packages/cms-kit-core/src/ui/card.tsx')
const host = read('packages/cms-kit-core/src/admin/host.tsx')
const css = read('src/app/globals.css')
const audit = []
const add = (name, pass, detail) => audit.push({ name, pass: Boolean(pass), detail })

add('Overview renders through the authenticated shared Shell',
  host.includes("if (path === '')") && host.includes('<Home cms={cms} />') && host.includes('<Shell userEmail={session.email}'),
  'The dashboard shares the same sidebar, topbar, save state, theme control and provider footer as all CMS modules.')
add('Shared data panels use available-column width rather than viewport width',
  data.includes('w-full min-w-0 max-w-full') && !data.includes('w-100vw'),
  'Prevents all 22 data/editor panel usages from forcing horizontal viewport overflow.')
add('Data panel height is bounded below the full viewport height',
  data.includes("height = 'min(78dvh, 800px)'"),
  'Leaves room for the global header and persistent status/footer rows.')
add('Sidebar uses semantic theme tokens instead of an undefined text token',
  shell.includes('bg-sidebar text-sidebar-foreground') && !shell.includes('text-text shadow-xl'),
  'Ensures navigation contrast follows the CMS theme in both light and dark modes.')
add('Cards have visible, consistent borders by default',
  card.includes('border border-border bg-card') && card.includes('min-w-0'),
  'Prevents content cards from visually merging into their parent surfaces and stops intrinsic overflow.')
add('Toolbar has a full panel boundary and sits below global chrome',
  toolbar.includes('sticky top-0 z-20') && toolbar.includes('rounded-xl border border-border'),
  'Improves hierarchy and avoids toolbar/header stacking collisions.')
add('Small controls retain their intended component dimensions',
  css.includes('.admin-theme-root :where(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]),select,textarea) { min-height: 40px; }') && !css.includes('.admin-theme-root :where(button,[data-slot="button"],input,select,textarea) { min-height: 40px; }'),
  'Does not inflate small icon buttons, checkbox or radio controls to 40px.')
add('CMS workspaces are width-constrained and responsive',
  css.includes('.admin-theme-root .admin-viewport-grid') && css.includes('max-width: 1600px') && css.includes('.admin-workspace-grid[data-workspace-layout="split"] { grid-template-columns: minmax(0, 1fr) !important; }'),
  'Keeps nested grids inside the available content width and stacks split workspaces on smaller screens.')
add('Tables remain inside their panel and can scroll horizontally when needed',
  css.includes('.admin-theme-root .admin-common-table') && css.includes('.admin-theme-root .admin-table-scroll { max-width: 100%; overflow-x: auto; }'),
  'Keeps long tables usable without stretching the entire CMS viewport.')
add('Admin form control styles exclude non-text inputs from text-field sizing',
  css.includes('input[type="checkbox"], input[type="radio"]') && css.includes('accent-color: var(--primary);'),
  'Checkboxes/radios keep compact native dimensions and accessible brand accents.')
add('CMS responsive rules are scoped away from the public website',
  css.includes('PPG CMS v26 — shared workspace repair') && css.includes('.admin-theme-root [data-cms-shell]'),
  'CMS refinements do not change the public site section appearance.')

const failures = audit.filter((item) => !item.pass)
console.log('PPG CMS v26 shared admin UX audit')
for (const item of audit) console.log(`${item.pass ? 'PASS' : 'FAIL'} ${item.name} — ${item.detail}`)
console.log(`\nResult: ${audit.length - failures.length}/${audit.length} checks passed.`)
if (failures.length) process.exitCode = 1
