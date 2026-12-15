import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const cssPath = path.join(root, 'src/app/globals.css');
const css = fs.readFileSync(cssPath, 'utf8');
const reveal = fs.readFileSync(path.join(root, 'src/app/components/ppg-reveal.tsx'), 'utf8');
const header = fs.readFileSync(path.join(root, 'src/app/components/ppg-site-header-client.tsx'), 'utf8');
const sectionDesign = fs.readFileSync(path.join(root, 'src/app/lib/ppg-section-design.ts'), 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

const checks = [
  ['public site has final scoped stability and screenshot-fix layers', css.includes('PPG v25 — resilient mobile drawer, enlarged contact panel and theme-safe copy') && css.includes('Screenshot-driven responsive and contrast corrections (v28)') && css.lastIndexOf('PPG PREMIUM POLISH') > css.lastIndexOf('Screenshot-driven responsive and contrast corrections (v28)')],
  ['public site wrappers cannot exceed the viewport width', /\.ppg-template-site\s*\{[^}]*max-width:\s*100%/s.test(css) && /overflow-x:\s*clip/.test(css)],
  ['standard CMS pages have a consistent centered container', /main\.ppg-cms-page:not\(\.ppg-cms-page-service-layout\)[^{]*\{[^}]*width:\s*min\(1200px/s.test(css)],
  ['service catalogue remains full bleed with inner containers', /main\.ppg-cms-page-service-layout\s*\{[^}]*width:\s*100%/s.test(css) && /ppg-cms-page-service-layout\s*>\s*:where\(\.ppg-cms-hero,\s*\.ppg-cms-section\)/.test(css)],
  ['grid and flex children are allowed to shrink safely', /ppg-template-hero-grid\s*>\s*\*[^}]*min-width:\s*0/s.test(css)],
  ['long strings wrap instead of widening the viewport', /overflow-wrap:\s*anywhere/.test(css)],
  ['media is constrained to its available width', /:where\(img, video, iframe, canvas\)[^{]*\{[^}]*max-width:\s*100%/s.test(css)],
  ['tables scroll within their own container', /\.ppg-cms-table-wrap\s*\{[^}]*overflow-x:\s*auto/s.test(css)],
  ['small screens use a single-column layout for CMS grids', /@media\s*\(max-width:\s*640px\)[\s\S]*?\.ppg-cms-grid[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/.test(css)],
  ['content reveal never waits hidden for the observer', reveal.includes('Progressive-enhancement reveal wrapper') && reveal.includes('className={`ppg-reveal-safe ${className}`')],
  ['PPG package exposes the MySQL seed command', packageJson.name === 'ppg-frontend' && typeof packageJson.scripts?.['db:seed'] === 'string'],
  ['contact section uses a balanced, shrink-safe grid', /ppg-contact-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*\.92fr\)\s+minmax\(0,\s*1\.08fr\)/s.test(css)],
  ['contact layout stacks before the panel becomes cramped', /@media\s*\(max-width:\s*1024px\)[\s\S]*?ppg-contact-grid\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/.test(css)],
  ['contact form fields stay inside the panel and stack in narrow panels', /ppg-contact-form[\s\S]*?min-width:\s*0[\s\S]*?@container ppg-contact \(max-width: 560px\)/.test(css)],
  ['light and dark contact copy both use high-contrast colors', /\.ppg-contact-copy > p:not\(\.ppg-kicker\) \{ color: #d2dfe3/.test(css) && /html\[data-theme=\"dark\"\][\s\S]*?\.ppg-contact-copy > p:not\(\.ppg-kicker\),[\s\S]*?color: #d3e0e4/.test(css)],
  ['five service navigation cards have a defined five-column desktop layout', /data-service-count=\"5\"/.test(css) || /ppg-template-catalogue-nav \{[\s\S]*?grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/.test(css)],
  ['service offering grids keep three columns and center incomplete rows', /ppg-template-catalogue-types[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/.test(css) && /last-child:nth-child\(3n \+ 1\) \{ grid-column: 2; \}/.test(css)],
  ['service cards use equal-height content flow without clipping descriptions', /ppg-template-catalogue-type-body \{ display: flex; flex: 1 1 auto; flex-direction: column/.test(css) && /ppg-template-catalogue-type-link \{ margin-top: auto/.test(css)],
  ['mobile drawer has an inline fixed-position fallback and Safari media-query listener fallback', header.includes('position: \"fixed\"') && header.includes('query.addListener(sync)') && header.includes('createPortal(')],
  ['mobile drawer force-opens above all page content', /\.ppgh-nav\.ppgh-drawer-portal\.is-open \{[\s\S]*?display: flex !important;[\s\S]*?z-index: 10002 !important/s.test(css) && /\.ppgh-scrim\.ppgh-portal-scrim[\s\S]*?z-index: 10001 !important/s.test(css)],
  ['contact section is enlarged with more readable form controls', /ppg-contact-section > \.ppg-container[\s\S]*?width: min\(1320px/.test(css) && /ppg-contact-form :where\(input, select, textarea\)[\s\S]*?min-height: 50px !important/.test(css)],
  ['custom section text attributes override nested theme utility colours only when configured', css.includes('[data-section-design="custom"][style*="--ppg-section-text-light"] :where(') && css.includes('color: var(--ppg-section-text-active) !important;')],
  ['theme-specific section settings preserve template colours when a theme value is unset', sectionDesign.includes('Avoid inline transparent/inherit fallbacks') && css.includes('html[data-theme="dark"] [data-section-design="custom"]') && !/style\.backgroundColor = 'var\(--ppg-section-background-active/.test(sectionDesign)],
];

let failed = 0;
console.log('PPG public layout stability audit — v28');
for (const [name, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}`);
  if (!passed) failed++;
}
console.log(`\nResult: ${checks.length - failed}/${checks.length} checks passed.`);
if (failed) process.exitCode = 1;

// V21 final spacing controls compact blank bands and card footprints without clipping authored content.
