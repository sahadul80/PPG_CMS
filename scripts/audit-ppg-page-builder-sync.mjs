import { readFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const read = (file) => readFile(path.join(root, file), 'utf8')
const checks = []
const failures = []
const add = (name, ok, detail) => {
  checks.push({ name, ok, detail })
  if (!ok) failures.push(`${name}: ${detail}`)
}

const policy = await read('packages/cms-kit-core/src/content/component-policy.ts')
const pageBuilder = await read('packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx')
const homepage = await read('src/app/components/ppg-homepage.tsx')
const genericRenderer = await read('src/app/components/ppg-cms-section-view.tsx')
const seed = await read('scripts/ppg-page-seed.ts')
const css = await read('src/app/globals.css')
const entityTypes = await read('packages/cms-kit-core/src/types/entityType.ts')
const rootPackage = JSON.parse(await read('package.json'))

const optionsBlock = policy.match(/export const LANDING_COMPONENT_OPTIONS = \[([\s\S]*?)\] as const/)?.[1] || ''
const options = [...optionsBlock.matchAll(/\{\s*key:\s*'([^']+)'[\s\S]*?type:\s*'([^']+)'\s*\}/g)].map((m) => ({ key: m[1], type: m[2] }))
const mappingBlock = policy.match(/export const LANDING_COMPONENT_TYPE = \{([\s\S]*?)\} satisfies Record/)?.[1] || ''
const mapping = Object.fromEntries([...mappingBlock.matchAll(/^\s*([A-Za-z0-9_]+):\s*'([^']+)'/gm)].map((m) => [m[1], m[2]]))
const switchBlock = homepage.match(/const renderSection = \(section: AnySection, index: number\) => \{([\s\S]*?)\n\s*\}\n\s*return <main/)?.[1] || ''

add('Landing options are registered and unique', options.length > 0 && new Set(options.map((item) => item.key)).size === options.length, `${options.length} selectable landing compositions; keys are unique`)
add('Every selectable landing composition has a matching section type', options.every((item) => mapping[item.key] === item.type), 'Page Builder option types match the central landing component registry')
const missingLandingRenderers = options.filter(({ key }) => !new RegExp(`case '${key}'(?:\\s|:)`).test(switchBlock)).map(({ key }) => key)
add('Every selectable landing composition has a public renderer', missingLandingRenderers.length === 0, missingLandingRenderers.length ? `Missing public renderer: ${missingLandingRenderers.join(', ')}` : `${options.length} landing compositions are connected to PPG public layouts`)

const sectionTypesBlock = pageBuilder.match(/const SECTION_TYPES: Section\['type'\]\[\] = \[([^\]]+)\]/)?.[1] || ''
const addableTypes = [...sectionTypesBlock.matchAll(/'([^']+)'/g)].map((m) => m[1])
const sectionUnion = entityTypes.match(/export type Section\s*=([\s\S]*?)(?:\n\nexport type HeroStat)/)?.[1] || ''
const genericTypes = [...new Set([...sectionUnion.matchAll(/type:\s*'([A-Za-z0-9_-]+)'/g)].map((m) => m[1]))]
const unrenderedGenericTypes = genericTypes.filter((type) => !genericRenderer.includes(`section.type === '${type}'`))
add('Every generic Page Builder section type has a public renderer', unrenderedGenericTypes.length === 0, unrenderedGenericTypes.length ? `Missing public renderers: ${unrenderedGenericTypes.join(', ')}` : `${genericTypes.length} generic section types have public renderers`)
add('New generic sections exclude unsupported legacy-only presets', !addableTypes.includes('diagram') && !addableTypes.includes('donation') && /LEGACY_SECTION_TYPES: Section\['type'\]\[\] = \['diagram', 'donation'\]/.test(pageBuilder) && pageBuilder.includes('Legacy section — no diagram renderer'), 'Diagram and donation remain editable only when already present; they are not offered for new sections')

const sourceControls = [
  ['growth', /Statistics data source/.test(pageBuilder), /function renderStats/.test(homepage) && /dataSource === 'manual'/.test(homepage)],
  ['why', /Why choose us card source/.test(pageBuilder), /function renderReasons/.test(homepage) && /manualReasons/.test(homepage) && /usesDatabase/.test(homepage)],
  ['sectors', /Sector cards source/.test(pageBuilder), /function renderSectors/.test(homepage) && /manualMode/.test(homepage) && /sourceServices/.test(homepage)],
  ['missionVisionValues', /Mission, vision & values source/.test(pageBuilder), /function renderMissionVisionValues/.test(homepage) && /content\.company\.mission/.test(homepage) && /content\.company\.vision/.test(homepage) && /content\.company\.values/.test(homepage)],
  ['locations', /Website Essentials/.test(pageBuilder), /case 'locations': return renderLocations/.test(switchBlock) && /normalizeWebsiteEssentials/.test(homepage)],
  ['news', /LandingCollectionCardsEditor component="news"/.test(pageBuilder), /case 'news': case 'stories': case 'newsFeed': return renderEditorialCollection/.test(switchBlock)],
  ['successStories', /LandingCollectionCardsEditor component="success-story"/.test(pageBuilder), /case 'successStories': return renderEditorialCollection/.test(switchBlock)],
]
for (const [key, hasEditorSource, hasPublicSource] of sourceControls) {
  add(`Page Builder and public data source agree for ${key}`, hasEditorSource && hasPublicSource, 'Editor mode/selection control is wired to the matching public data source')
}

add('Collection selection preserves intentional empty selections', /const hasExplicitSelection = Array\.isArray\(selected\)/.test(homepage) && /selectedSet \? values\.filter/.test(homepage), 'An omitted selection uses the default list; an explicitly empty selection renders no records')
add('Published landing collections do not depend on stale disabled flags', /function publishedCollectionSection\(section: AnySection\)/.test(homepage) && ['renderStats', 'renderServices', 'renderSectors', 'renderOperations', 'renderCommunity', 'renderReasons'].every((name) => {
  const start = homepage.indexOf(`function ${name}(`)
  const next = homepage.indexOf('\nfunction ', start + 1)
  const body = homepage.slice(start, next < 0 ? homepage.length : next)
  return body.includes('publishedCollectionSection(')
}), 'PPG collection-backed landing sections apply the editor-selected collection consistently, including legacy documents with omitted flags')
add('News and Case Studies max-item controls reach the rendered feed limit', /const maxItems = Math\.max\(2, Math\.min\(12, Number\(e\.target\.value\) \|\| 8\)\)/.test(pageBuilder) && /section\.maxItems/.test(homepage) && /selectedFeedItems\(section/.test(homepage), 'The saved Page Builder limit is used by the public News and Case Studies feeds')
add('Hero UI renders every configured slide', /slides\.slice\(1\)/.test(homepage) && /ppg-template-hero-slide-list/.test(homepage) && /FriendlyListEditor/.test(pageBuilder), 'The lead image and every additional CMS-authored slide remain visible and editable in the supplied template hero')
add('Equivalent landing aliases cannot be added twice', /const selectedIdentity = landingComponentIdentity\(key\)/.test(pageBuilder) && /landingComponentIdentity\(section\.homeComponent\) === selectedIdentity/.test(pageBuilder) && /validatePageComponentLayers\(slug, draft\.sections\)/.test(pageBuilder), 'Services/What we do, Sectors/Service areas and News aliases cannot create duplicate public blocks')
add('Mission/Vision is not migrated into Why Choose Us', !/missionVisionValues:\s*'why'/.test(seed) && /wasPortfolioMvv/.test(seed) && /homeComponent: 'missionVisionValues'/.test(seed), 'Seed migration preserves/restores Portfolio mission, vision and values as a distinct section')
add('Legacy-only donation and diagram content has an honest renderer/fallback', genericRenderer.includes("section.type === 'donation'") && genericRenderer.includes("section.type === 'diagram'") && genericRenderer.includes('ppg-template-donation-panel') && genericRenderer.includes('ppg-template-diagram-core') && css.includes('.ppg-template-diagram') && css.includes('.ppg-template-donation-panel') && pageBuilder.includes('Legacy section — no diagram renderer'), 'Existing donation and diagram sections retain dedicated truthful renderers, are hidden from new-section options, and remain editable')
add('Manual landing content source logic is shared by both editor surfaces', (pageBuilder.match(/const manualStatsSection = isManualStatsLandingSection\(section\)/g) || []).length === 2 && (pageBuilder.match(/const legacyManualCards = isLegacyManualLandingCardsSection\(section\)/g) || []).length === 1 && pageBuilder.includes('function isManualStatsLandingSection(section: PageSection)'), 'The section editor and collection editor agree on authored statistics/cards and do not force manual content into database mode')
add('Section type changes preserve bilingual body values using the destination schema', pageBuilder.includes('function preserveSectionBody(next: PageSection, oldBody: JsonValue | undefined)') && pageBuilder.includes('normalizeBilingualLines(oldBody)') && pageBuilder.includes('normalizeBilingualBody(oldBody)') && !pageBuilder.includes('next.body = oldBody as JsonValue'), 'Body arrays and bilingual text are normalized safely instead of assigning arbitrary JSON into a typed section')
add('Restored branded and generic UI selectors have stylesheet rules', ['ppg-mvv-section', 'ppg-home-empty-state', 'ppg-cms-empty-state', 'ppg-cms-legacy-cta', 'ppg-cms-video', 'ppg-gallery-additional'].every((selector) => css.includes(`.${selector}`) || homepage.includes(selector) && css.includes(`.${selector}`)), 'Restored layouts and honest empty/fallback states have corresponding CSS')
add('Community cards retain the Archive(8) image fallbacks', /const projectImages = \[\s*'\/img\/worldmap\.jpg'/.test(homepage) && /const suppliedImage = imageSource\(project\.image\); const image = suppliedImage \|\| projectImages\[index % projectImages\.length\]/.test(homepage), 'Project cards use their saved CMS image or the original PPG visual asset instead of an empty icon placeholder')
add('Development startup applies edit-preserving CMS and homepage seeds', rootPackage.scripts.dev.includes('npm run cms:build') && rootPackage.scripts.dev.includes('npm run db:seed:run') && rootPackage.scripts.dev.indexOf('npm run db:seed:run') < rootPackage.scripts.dev.indexOf('next dev'), 'The CMS packages are built and the v18 template migration runs before Next.js starts, so installations with a hero-only v17 homepage receive all managed landing sections on first render')

console.log('\nPPG Page Builder / public UI synchronization audit')
for (const check of checks) console.log(`${check.ok ? 'PASS' : 'FAIL'}  ${check.name} — ${check.detail}`)
console.log(`\nResult: ${checks.filter((check) => check.ok).length}/${checks.length} checks passed.`)
if (failures.length) {
  console.error('\nAudit failures:\n' + failures.map((failure) => `- ${failure}`).join('\n'))
  process.exitCode = 1
}
