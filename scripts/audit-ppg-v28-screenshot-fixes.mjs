import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const files = {
  shell: await readFile(new URL('../packages/cms-kit-core/src/admin/Shell.tsx', import.meta.url), 'utf8'),
  sidebar: await readFile(new URL('../packages/cms-kit-core/src/admin/cms/AdminAppShell.tsx', import.meta.url), 'utf8'),
  css: await readFile(new URL('../src/app/globals.css', import.meta.url), 'utf8'),
  pageBuilder: await readFile(new URL('../packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx', import.meta.url), 'utf8'),
  portfolio: await readFile(new URL('../packages/cms-kit-portfolio/src/admin/PortfolioPage.tsx', import.meta.url), 'utf8'),
  contentEditor: await readFile(new URL('../packages/cms-kit-site-content/src/admin/ContentEditor.tsx', import.meta.url), 'utf8'),
}

const checks = [
  ['navigation sections are bucketed into a stable order', /const sectionOrder = \['Workspace', 'Website', 'Content', 'Communication', 'Settings'\]/.test(files.shell) && /const orderedEntries = orderedSections\.flatMap/.test(files.shell)],
  ['mobile navigation drawer can occupy the full viewport', /w-full max-w-full min-w-0 shrink-0/.test(files.sidebar) && /\.admin-theme-root \.admin-sidebar\s*\{\s*width: 100vw !important/.test(files.css)],
  ['drawer scrim uses a neutral full-screen button surface', /cms-admin-drawer-scrim fixed inset-0 z-40 m-0 h-full w-full rounded-none border-0 bg-black\/50 p-0 shadow-none/.test(files.shell)],
  ['mobile page selector has a bounded height and internal scrolling', /className="pb-page-selector"/.test(files.pageBuilder) && /\.pb-workspace > \.pb-page-selector/.test(files.css) && /height: min\(42dvh, 320px\) !important/.test(files.css)],
  ['catalogue service title stacks and avoids mid-word wrapping on tablet/mobile', /grid-template-columns: minmax\(0, 1fr\) !important/.test(files.css) && /overflow-wrap: normal;\s*word-break: normal/.test(files.css)],
  ['catalogue artwork caption has a usable mobile width', /\.ppg-template-catalogue-art-caption\s*\{\s*right: 16px;\s*bottom: 16px;\s*width: min\(56%, 230px\)/.test(files.css)],
  ['hero focus strip uses a stable dark background with readable copy', /\.ppg-template-hero-focus\s*\{\s*color: #f4f7f9;\s*background: #1d303b/.test(files.css)],
  ['mission panels no longer use the theme foreground token as a background', /\.ppg-template-mission\s*\{\s*color: #f4f7f9;\s*background: #172a35/.test(files.css) && /\.ppg-template-mission-heading\s*\{\s*color: #f4f7f9;\s*background: #263d49/.test(files.css)],
  ['operations intro and carousel toolbar have dark contrast on the pale surface', /\.ppg-operations \.ppg-heading-light h2,/.test(files.css) && /\.ppg-operations \.ppg-steps-carousel-toolbar > span \{ color: #536b79; \}/.test(files.css)],
  ['How we work cards use an opaque light surface and dark readable copy', /\.ppg-operations \.ppg-steps-slide\s*\{[\s\S]*?background: #fff;[\s\S]*?border-color: #cbd9df;/.test(files.css) && /\.ppg-operations \.ppg-steps-slide p \{ color: #4d606b; \}/.test(files.css)],
  ['How we work controls, focus rings and pagination are visible on light surface', /\.ppg-operations \.ppg-steps-controls button:focus-visible/.test(files.css) && /\.ppg-operations \.ppg-steps-pagination span\.is-active \{ background: #355e6e; \}/.test(files.css)],
  ['How we work switches to a coordinated dark palette in dark theme', /html\[data-theme=\"dark\"\] \.ppg-template-site \.ppg-operations \{[\s\S]*?background: #142832;/.test(files.css) && /html\[data-theme=\"dark\"\] \.ppg-template-site \.ppg-operations \.ppg-steps-slide p \{ color: #c4d1d7; \}/.test(files.css)],
  ['mobile process carousel shows one complete card per snap position', /\.ppg-operations \.ppg-steps-slide\s*\{\s*flex: 0 0 100%;\s*min-width: 0;/.test(files.css)],
  ['portfolio English fields span the full row', /<FormField className=\{SPAN_2\} label=\{`\$\{title\} — English`\}>/.test(files.portfolio)],
  ['content editor dialog is wider on desktop and uses mobile width', /w-\[min\(820px,calc\(100vw-32px\)\)\]/.test(files.contentEditor) && /max-\[720px\]:w-full/.test(files.contentEditor)],
]

for (const [label, passed] of checks) {
  assert.ok(passed, label)
  process.stdout.write(`✓ ${label}\n`)
}
process.stdout.write(`\n${checks.length}/${checks.length} screenshot-fix checks passed.\n`)
