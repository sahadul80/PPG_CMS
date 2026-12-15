import fs from 'node:fs'
const shell = fs.readFileSync('packages/cms-kit-core/src/admin/Shell.tsx', 'utf8')
const pages = fs.readFileSync('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx', 'utf8')
const sitePages = fs.readFileSync('packages/cms-kit-site-content/src/admin/SitePagesWorkspace.tsx', 'utf8')
const checks = [
  ['singleton section labels are suppressed', shell.includes('sectionCount > 1 && !compactSidebar')],
  ['single-destination collapsible groups are flattened', shell.includes('if (children.length === 1)')],
  ['empty navigation groups are omitted', shell.includes('if (children.length === 0) return []')],
  ['multi-item sections retain headings', shell.includes('AdminNavigationSectionLabel') && shell.includes('sectionCount > 1')],
  ['page builder guidance is concise', pages.includes('Select a page to edit its sections. Add internal pages from Site Navigation.')],
  ['site pages guidance is concise', sitePages.includes('Edit page sections and layouts in Page Builder.')],
]
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`)
if (checks.some(([, ok]) => !ok)) process.exit(1)
console.log(`${checks.length}/${checks.length} navigation-density checks passed`)
