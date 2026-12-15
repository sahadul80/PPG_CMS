import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const css = fs.readFileSync(path.join(root, 'src/app/globals.css'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const checks = [
  ['premium palette tokens are defined', /--ppg-premium-ink:\s*#203541/.test(css) && /--ppg-premium-teal:\s*#397b82/.test(css) && /--ppg-premium-brass:\s*#b18a55/.test(css)],
  ['public site typography is scoped', /\.ppg-template-site[\s\S]*?font-family:\s*"Plus Jakarta Sans"/.test(css) && /\.ppg-template-site :where\(h1,h2,h3,h4\)[\s\S]*?"Fraunces"/.test(css)],
  ['public cards receive premium shape and elevation', /\.ppg-template-site :where\(\.card,\.service-card,\.ppg-service-card/.test(css) && /--ppg-premium-shadow-hover/.test(css)],
  ['public controls have visible keyboard focus', /\.ppg-template-site :where\(a,button,input,select,textarea\):focus-visible/.test(css)],
  ['dark public theme has matching surfaces', /html\[data-theme="dark"\] \.ppg-template-site/.test(css)],
  ['CMS design tokens are refined without changing routes', /\.admin-theme-root\s*\{[\s\S]*?--primary:\s*#2d5965/.test(css)],
  ['CMS inputs and buttons have consistent focus states', /\.admin-theme-root :where\(input,select,textarea\):focus-visible/.test(css) && /\.admin-theme-root :where\(button:focus-visible,\[data-slot="button"\]:focus-visible\)/.test(css)],
  ['table hierarchy and hover affordance are defined', /\.admin-theme-root :where\(table thead th\)/.test(css) && /table tbody tr:hover/.test(css)],
  ['motion respects reduced-motion preference', /@media \(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.admin-theme-root \*/.test(css)],
  ['premium audit is part of the standard CMS audit', pkg.scripts['cms:audit-premium'] === 'node scripts/audit-ppg-premium-polish.mjs' && pkg.scripts['cms:audit']?.includes('npm run cms:audit-premium')],
];
let failed = 0;
for (const [name, pass] of checks) {
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}`);
  if (!pass) failed++;
}
console.log(`\n${checks.length - failed}/${checks.length} premium polish checks passed`);
if (failed) process.exit(1);
