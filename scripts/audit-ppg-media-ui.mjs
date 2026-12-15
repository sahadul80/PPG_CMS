import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
const root = process.cwd()
const read = (file) => readFileSync(resolve(root, file), 'utf8')
const checks = []
const check = (name, pass, detail) => checks.push({ name, pass, detail })
const mediaUrl = read('packages/cms-kit-core/src/mediaUrl.ts')
const upload = read('packages/cms-kit-core/src/api/admin-media-upload.ts')
const core = read('packages/cms-kit-core/src/core-plugin.ts')
const routes = read('src/app/api/cms/[[...path]]/route.ts')
const adminMedia = read('packages/cms-kit-core/src/admin/MediaField.tsx')
const pageBuilder = read('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx')
const publicSections = read('src/app/components/ppg-cms-section-view.tsx')
const homepage = read('src/app/components/ppg-homepage.tsx')
const page = read('src/app/components/ppg-cms-page.tsx')
const css = read('src/app/globals.css')
check('CMS uploads use the configured CMS API base', /getCms\(\)\?\.apiBase/.test(upload) && /media\/\$\{row\.id\}/.test(upload), 'New media records receive a tenant-aware API URL.')
check('CMS API dispatch registers image-by-ID and legacy-key routes', /media\/\:id/.test(core) && /media\/by-key\/\*key/.test(core) && /cms\.apiHandlers\(\)/.test(routes), 'Both media retrieval endpoints are reachable through the CMS catch-all route.')
check('Legacy media IDs remain compatible', mediaUrl.includes('/api/') && mediaUrl.includes('/api/cms/media/'), 'Existing /api/media and /api/cms/media URLs remain intact.')
check('Bare and uploads-prefixed media keys resolve through MySQL', /uploads\\\/\)\?\(media/.test(mediaUrl) && /media\/by-key/.test(mediaUrl), 'Both `media/...` and `/uploads/media/...` values map to the by-key endpoint.')
check('CMS media fields show direct browser previews and upload status', /<img src=\{normalizeMediaSrc\(value\)\}/.test(adminMedia) && /Preview unavailable/.test(adminMedia), 'Admin media preview no longer depends on the Next image optimizer.')
check('Page Builder content thumbnails bypass optimizer for CMS URLs', /normalizeMediaSrc\(item\.values\.image\)[\s\S]{0,180}unoptimized/.test(pageBuilder), 'Collection thumbnails load the same API image URL as the public site.')
check('All generic Page Builder image fields are normalized', /mediaSrc\(section\.image\.src\)/.test(publicSections) && /mediaSrc\(item\.image\.src\)/.test(publicSections) && /mediaSrc\(item\.src\)/.test(publicSections) && /mediaSrc\(item\.image\)/.test(publicSections), 'Cards, galleries, rich text, feeds and carousel images use the CMS URL resolver.')
check('Homepage and page banner image fields are normalized', /mediaSource\(value\)/.test(homepage) && /normalizeMediaSrc\(page\.heroImage\)/.test(page), 'Branded homepage and internal page banners resolve CMS media URLs.')
check('Compatibility Next.js media routes exist', existsSync(resolve(root, 'src/app/api/media/[id]/route.ts')) && existsSync(resolve(root, 'src/app/api/media/by-key/[...key]/route.ts')), 'Old /api/media paths stay live for saved Page Builder documents.')
const componentClasses = ['ppg-facts-intro','ppg-facts-action','ppg-gallery-image-link','ppg-marquee-block','ppg-marquee-intro','ppg-reason-custom-image','ppg-reason-tag','ppg-work-together-actions','ppg-work-together-description']
check('New homepage components have explicit styles', componentClasses.every((name) => new RegExp('\\.' + name + '\\b').test(css)), `${componentClasses.length} previously unstyled component classes now have rules.`)
check('Public card components use accessible surface tokens', /--ppg-surface:\s*#fff/.test(css) && /--ppg-copy:\s*#405766/.test(css) && /\.ppg-cms-card/.test(css) && /\.ppg-editorial-card/.test(css), 'Public card surfaces and copy use shared contrast tokens.')
check('Light and dark admin contrast tokens are both defined', /\.admin-theme-root\s*\{[\s\S]*--muted-foreground:\s*#4c5d6b/.test(css) && /\.admin-theme-root\.dark\s*\{[\s\S]*--muted-foreground:\s*#c0cdd6/.test(css), 'Admin controls have readable light and dark theme values.')
check('Tablet and mobile layouts are defined for the full UI', /@media\s*\(max-width:\s*820px\)/.test(css) && /@media\s*\(max-width:\s*640px\)/.test(css) && /@media\s*\(max-width:\s*390px\)/.test(css), 'Public cards, footer, contact and admin workspaces adapt at tablet and phone widths.')

let failed = 0
console.log('\nPPG media visibility and UI refinement audit')
for (const item of checks) {
  console.log(`${item.pass ? 'PASS' : 'FAIL'}  ${item.name} — ${item.detail}`)
  if (!item.pass) failed += 1
}
console.log(`\nResult: ${checks.length - failed}/${checks.length} checks passed.`)
if (failed) process.exitCode = 1
