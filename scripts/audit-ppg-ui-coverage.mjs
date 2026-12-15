import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const read = (path) => readFileSync(resolve(process.cwd(), path), 'utf8')
const failures = []
const expect = (condition, message) => { if (!condition) failures.push(message) }

const homepage = read('src/app/components/ppg-homepage.tsx')
const siteContent = read('src/app/lib/ppg-site-content.ts')
const sections = read('src/app/components/ppg-cms-section-view.tsx')
const page = read('src/app/components/ppg-cms-page.tsx')
const styles = read('src/app/globals.css')
const policy = read('packages/cms-kit-core/src/content/component-policy.ts')
const schema = read('packages/cms-kit-core/src/server/schema.ts')
const migration = read('packages/cms-kit-core/migrations/0002_mysql_blob_media.sql')
const corePackage = JSON.parse(read('packages/cms-kit-core/package.json'))

for (const key of ['hero', 'growth', 'visaFeature', 'marquee', 'about', 'services', 'sectors', 'operations', 'community', 'why', 'news', 'successStories', 'workTogether', 'contact']) {
  expect(homepage.includes(`case '${key}'`) || key === 'hero' && homepage.includes("case 'hero'"), `Homepage renderer is missing the "${key}" landing section.`)
}
expect(siteContent.includes('getPpgHomepageCollections'), 'Homepage News / Case Studies must load from the Site Content MySQL feed.')
expect(siteContent.includes("getPublishedFeed(['news']"), 'Homepage News feed must use published MySQL records.')
expect(siteContent.includes("getPublishedFeed(['success-story']"), 'Homepage Case Studies feed must use published MySQL records.')

for (const cls of [
  'ppg-editorial-section', 'ppg-editorial-grid', 'ppg-editorial-card', 'ppg-editorial-copy',
  'ppg-editorial-image', 'ppg-editorial-link', 'ppg-editorial-footer', 'ppg-home-inline-cta',
  'ppg-cms-hero-content', 'ppg-cms-hero-image', 'ppg-cms-home-hero-slides',
  'ppg-cms-home-hero-slide', 'ppg-cms-carousel-track', 'ppg-cms-carousel-card',
  'ppg-cms-collection-meta', 'ppg-cms-collection-metric', 'ppg-cms-location-map',
  'ppg-cms-location-map-frame', 'ppg-cms-contact-form-section', 'ppg-cms-job-details',
  'ppg-cms-job-meta', 'ppg-cms-job-application',
]) {
  expect(new RegExp(`\\.${cls}(?![A-Za-z0-9_-])`).test(styles), `Public UI styles are missing .${cls}.`)
}
expect(policy.includes("{ key: 'news'") && policy.includes("{ key: 'successStories'"), 'Page Builder is missing editable News / Case Studies landing options.')
expect(sections.includes('ppg-cms-home-hero-slides') && sections.includes('ppg-cms-carousel-track'), 'Page Builder section renderer does not expose the carousel layouts.')
expect(page.includes('ppg-cms-job-application') && page.includes('ppg-cms-hero-content'), 'Published page renderer is missing job or page-hero UI.')

expect(schema.includes('customType') && /dataType\s*\(\)\s*\{\s*return\s*'longblob'/m.test(schema), 'Drizzle schema must map the media byte column to native MySQL LONGBLOB.')
expect(migration.includes('`blob_data` LONGBLOB NOT NULL'), 'MySQL media migration must create the blob_data LONGBLOB column.')
expect(!corePackage.dependencies?.['@aws-sdk/client-s3'] && !corePackage.dependencies?.['@aws-sdk/s3-request-presigner'], 'CMS core must not require AWS SDK packages for media uploads.')

if (failures.length) {
  console.error(`PPG UI / MySQL media audit failed (${failures.length} checks):`)
  for (const failure of failures) console.error(` - ${failure}`)
  process.exitCode = 1
} else {
  console.log('PPG UI / MySQL media audit passed.')
  console.log('Verified homepage sections, database-backed News and Case Studies, Page Builder rendering styles, LONGBLOB schema and no AWS SDK dependency.')
}
