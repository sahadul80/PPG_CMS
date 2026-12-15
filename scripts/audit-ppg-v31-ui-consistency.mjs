import fs from 'node:fs'

const shell = fs.readFileSync('packages/cms-kit-core/src/admin/Shell.tsx', 'utf8')
const portfolio = fs.readFileSync('packages/cms-kit-portfolio/src/admin/PortfolioPage.tsx', 'utf8')
const pageBuilder = fs.readFileSync('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx', 'utf8')
const checks = [
  ['link navigation sections are normalized before grouping', /section:\s*entry\.section\.trim\(\)\s*\|\|\s*'Other'/.test(shell)],
  ['single-destination navigation sections are normalized', /children\[0\]\.label,\s*icon:[^\n]+section:\s*entry\.section\.trim\(\)/.test(shell) || (shell.includes("section: entry.section.trim() || 'Other'") && shell.includes('children[0].label'))],
  ['collapsible navigation sections are normalized', /kind:\s*'group',[^\n]+section:\s*entry\.section\.trim\(\)/.test(shell)],
  ['section labels compare canonical section names', /visibleGroups\[index\s*-\s*1\]\.section\s*!==\s*group\.section/.test(shell)],
  ['portfolio bilingual editor fields use the full available width', /className="w-full min-w-0 max-w-none"/.test(portfolio)],
  ['page selector buttons do not inherit oversized default minimum heights', /min-h-0 w-full max-w-full flex-col items-start justify-start/.test(pageBuilder)],
  ['page navigation breadcrumbs wrap instead of overflowing narrow screens', /max-w-full break-words text-left text-muted-foreground/.test(pageBuilder)],
  ['long navigation paths are not duplicated in browser hover tooltips', !/title=\{page\.navigationPath \|\| page\.slug\}/.test(pageBuilder)],
]
let failed = 0
for (const [label, pass] of checks) {
  console.log(`${pass ? 'PASS' : 'FAIL'} ${label}`)
  if (!pass) failed++
}
console.log(`\n${checks.length - failed}/${checks.length} UI consistency checks passed.`)
if (failed) process.exit(1)
