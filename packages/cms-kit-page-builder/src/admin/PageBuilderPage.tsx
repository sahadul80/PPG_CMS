'use client'

import { NativeSelect } from '@cms-kit/core/ui/native-select'
import { Textarea } from '@cms-kit/core/ui/textarea'

import type { ExternalValue, JsonObject, JsonValue } from '@cms-kit/core/types/json'


import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowDown, ArrowUp, Copy, ExternalLink, Eye, EyeOff, Plus, Trash2, ChevronDown, ChevronUp, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonClassName } from '@cms-kit/core/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cms-kit/core/ui/card'
import { Input } from '@cms-kit/core/ui/input'
import { Checkbox } from '@cms-kit/core/ui/checkbox'
import { Label } from '@cms-kit/core/ui/label'
import { MediaField } from '@cms-kit/core/admin/MediaField'
import { deleteEditablePage, getEditablePage, getPageBuilderIndex, saveEditablePage, setEditablePageNavigationVisibility, type PageIndexItem } from '../client.js'
import type { Bilingual, CmsTypography, PageData, PageSection, Section, SectionButtonConfig, SectionDesign, ServiceMotionSettings } from '@cms-kit/core/types/entityType'
import CmsTypographyEditor from '@cms-kit/core/admin/CmsTypographyEditor'
import { normalizeCmsTypography } from '@cms-kit/core/theme/cmsTypography'
import { LANDING_COMPONENT_OPTIONS, landingComponentIdentity, pageSectionRenderIdentity, validatePageComponentLayers, type LandingComponentKey } from '@cms-kit/core/content/component-policy'
import { AdminErrorState, AdminSectionTabs, PageLoading, SectionToolbar } from '@cms-kit/core/admin/AdminCommon'
import LandingCollectionCardsEditor from './LandingCollectionCardsEditor.js'
import { ContentEditor } from '@cms-kit/site-content/admin/ContentEditor'
import { listContent } from '@cms-kit/site-content/client'
import { COMPONENTS, PPG_CONTENT_COMPONENTS, FIXED_CONTENT_PARENT, getDefaultContentParent, type ContentComponent, type ContentRecord } from '@cms-kit/core/content/components'
import { normalizeMediaSrc } from '@cms-kit/core/mediaUrl'
import { useAdminActions, useRegisterAdminActions } from '@cms-kit/core/admin/AdminActionContext'
import { AdminDataContainer, AdminWorkspaceGrid } from '@cms-kit/core/admin/cms/index'
import Image from 'next/image'
import Select from '@cms-kit/core/ui/select'
import { supportsLocationMap } from '@cms-kit/core/content/locationMap'

const SECTION_TYPES: Section['type'][] = ['richText', 'stats', 'cards', 'gallery', 'timeline', 'table', 'video', 'cta', 'noticeList', 'contact', 'carousel', 'contentFeed', 'reports']
const LEGACY_SECTION_TYPES: Section['type'][] = ['diagram', 'donation']
const VALID_SECTION_TYPES: Section['type'][] = [...SECTION_TYPES, ...LEGACY_SECTION_TYPES]
const COLLECTION_SECTION_TYPES = new Set<Section['type']>(['richText', 'stats', 'cards', 'gallery', 'timeline', 'table', 'video', 'cta', 'noticeList', 'contact', 'carousel', 'contentFeed', 'reports'])

type PageEditorTab = 'seo' | 'typography' | 'configuration' | 'sections'

const FIELD_CLASS = 'cms-field flex min-w-0 flex-col gap-1.5 text-sm [&>span]:font-semibold [&_b]:text-destructive [&_input:disabled]:cursor-default [&_input:disabled]:bg-muted/50 [&_input:disabled]:opacity-100 [&_textarea:disabled]:cursor-default [&_textarea:disabled]:bg-muted/50 [&_textarea:disabled]:opacity-100 [&_select:disabled]:cursor-default [&_select:disabled]:bg-muted/50 [&_select:disabled]:opacity-100'
const PAGE_FIELD_CLASS = FIELD_CLASS
const FORM_GRID_CLASS = 'cms-form-grid grid grid-cols-2 gap-3.5 max-[760px]:grid-cols-1'
const ARRAY_FIELDSET_CLASS = 'cms-array-fieldset col-span-full min-w-0 rounded-md border border-border bg-card p-3 [&>legend]:flex [&>legend]:items-center [&>legend]:gap-1.25 [&>legend]:px-1.5 [&>legend]:text-xs [&>legend]:font-semibold [&>legend]:text-muted-foreground [&>legend_span]:rounded-full [&>legend_span]:border [&>legend_span]:border-border [&>legend_span]:bg-card [&>legend_span]:px-1.5 [&>legend_span]:py-0.5 [&>legend_span]:text-xs [&>legend_span]:text-muted-foreground'
const SECTION_TAB_PANEL_CLASS = 'pb-section-tab-panel grid min-w-0 gap-3 [&>.cms-array-fieldset:first-child]:mt-0 [&_.pb-button-settings]:mt-0 [&_.pb-button-settings]:p-3.5 [&_.pb-button-settings]:border [&_.pb-button-settings]:rounded-md [&_.pb-button-settings>legend]:px-1.5 [&_.pb-button-settings>legend]:text-sm [&_.pb-button-settings>legend]:font-semibold [&[hidden]]:!hidden'
const REPEAT_HEADER_CLASS = 'cms-repeat-head grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border bg-muted/35 p-2 max-[700px]:grid-cols-1'
const REPEAT_ACTION_GROUP_CLASS = 'cms-repeat-actions inline-flex min-w-0 shrink-0 items-center gap-1.5 rounded-md border border-border bg-muted/60 p-1 max-[700px]:grid max-[700px]:w-full max-[700px]:grid-cols-3'
const REPEAT_ACTION_CLASS = 'cms-repeat-action inline-flex min-h-9 min-w-0 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-semibold text-foreground shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 max-[700px]:w-full max-[700px]:gap-1 max-[700px]:px-1'
const REPEAT_REMOVE_CLASS = `${REPEAT_ACTION_CLASS} cms-repeat-action--danger`
const ADD_ROW_CLASS = 'cms-add-row inline-flex min-h-9 w-max items-center gap-1.5 rounded-md border border-dashed border-primary/45 bg-transparent px-2.5 py-2 text-xs font-semibold text-primary hover:bg-muted'
const EMPTY_STATE_CLASS = 'admin-empty-state grid min-h-28 place-items-center rounded-md border border-dashed border-border bg-background p-5 text-center text-sm text-muted-foreground'

function layoutsForSection(type: Section['type']): Array<'grid' | 'carousel' | 'masonry' | 'list'> {
  if (type === 'gallery') return ['grid', 'masonry']
  if (type === 'cards' || type === 'contentFeed') return ['grid', 'carousel', 'masonry', 'list']
  if (type === 'carousel') return ['carousel', 'grid', 'list']
  if (type === 'stats') return ['grid', 'list']
  return ['list']
}

function isProjectsCollectionMarker(section: PageSection) {
  const candidate = section as PageSection & { collectionKind?: string; dataSource?: string; components?: string[]; heading?: Bilingual }
  const heading = `${candidate.heading?.en || ''} ${candidate.heading?.bn || ''}`.toLowerCase()
  if (candidate.dataSource === 'manual') return false
  return candidate.collectionKind === 'projects'
    || candidate.contentCollection?.component === 'project'
    || (candidate.type === 'contentFeed' && candidate.components?.[0] === 'project')
    || (/community/.test(heading)
      && ['cards', 'carousel', 'contentFeed', 'gallery'].includes(candidate.type))
}

function isProjectsCollectionPresentation(section: PageSection) {
  return ['cards', 'carousel', 'contentFeed', 'gallery'].includes(section.type)
    && (section as PageSection & { dataSource?: string }).dataSource !== 'manual'
    && !['news', 'stories', 'newsFeed', 'successStories'].includes(String(section.homeComponent || ''))
}

function defaultCollectionComponent(type: Section['type'], homeComponent?: PageSection['homeComponent']): ContentComponent {
  if (homeComponent === 'growth') return 'stat'
  if (homeComponent === 'why') return 'reason'
  if (homeComponent === 'operations') return 'operation'
  if (homeComponent === 'community') return 'project'
  if (homeComponent === 'services' || homeComponent === 'impactCards' || homeComponent === 'developmentAreas') return 'service'
  if (type === 'stats') return 'stat'
  if (type === 'reports') return 'report'
  if (type === 'noticeList') return 'notice'
  if (type === 'carousel') return 'news'
  return 'project'
}
const blankBi = (): Bilingual => ({ en: '', bn: '' })
const defaultButton = (visible = false): SectionButtonConfig => ({ visible, mode: 'primary', label: { en: 'Learn more', bn: 'Learn more' }, secondaryLabel: { en: 'Contact us', bn: 'Contact us' }, href: '/contact', secondaryHref: '/contact', action: 'route', secondaryAction: 'route' })

function hasAuthoredSectionItems(section: PageSection): boolean {
  const items = (section as unknown as { items?: unknown }).items
  return Array.isArray(items) && items.length > 0
}

function isLegacyManualLandingCardsSection(section: PageSection): boolean {
  return ['why', 'sectors', 'developmentAreas', 'missionVisionValues'].includes(String(section.homeComponent || ''))
    && !section.dataSource
    && section.contentCollection?.enabled !== true
    && hasAuthoredSectionItems(section)
}

function isManualStatsLandingSection(section: PageSection): boolean {
  return section.homeComponent === 'growth'
    && (section.dataSource === 'manual'
      || (!section.dataSource && section.contentCollection?.enabled !== true && hasAuthoredSectionItems(section)))
}

function normalizeBilingualBody(value: JsonValue | undefined): Bilingual | undefined {
  if (Array.isArray(value)) {
    const lines = value.map((item) => normalizeBilingualBody(item))
    if (!lines.length || lines.some((line) => !line)) return undefined
    return {
      en: lines.map((line) => line!.en).join('\n'),
      bn: lines.map((line) => line!.bn).join('\n'),
    }
  }
  if (!value || typeof value !== 'object') return undefined
  const source = value as JsonObject
  if (typeof source.en !== 'string' && typeof source.bn !== 'string') return undefined
  return {
    en: typeof source.en === 'string' ? source.en : '',
    bn: typeof source.bn === 'string' ? source.bn : '',
  }
}

function normalizeBilingualLines(value: JsonValue | undefined): Bilingual[] | undefined {
  if (Array.isArray(value)) {
    const lines = value.map((item) => normalizeBilingualBody(item))
    if (!lines.length || lines.some((line) => !line)) return undefined
    return lines as Bilingual[]
  }
  const line = normalizeBilingualBody(value)
  return line ? [line] : undefined
}

function preserveSectionBody(next: PageSection, oldBody: JsonValue | undefined): PageSection {
  if (oldBody === undefined) return next
  if (next.type === 'richText') {
    const body = normalizeBilingualLines(oldBody)
    return body ? { ...next, body } : next
  }
  if (next.type === 'diagram' || next.type === 'video' || next.type === 'cta'
    || next.type === 'donation' || next.type === 'carousel' || next.type === 'reports') {
    const body = normalizeBilingualBody(oldBody)
    return body ? { ...next, body } : next
  }
  return next
}
function blankSection(type: Section['type'], title: Bilingual = blankBi()): PageSection {
  const bi = blankBi()
  let section: JsonObject
  switch (type) {
    case 'richText': section = { type, heading: { ...title }, body: [{ ...bi }] }; break
    case 'stats': section = { type, heading: { ...title }, eyebrow: { ...bi }, introBody: { ...bi }, items: [] }; break
    case 'cards': section = { type, heading: { ...title }, items: [], columns: 3 }; break
    case 'gallery': section = { type, heading: { ...title }, items: [], columns: 3 }; break
    case 'timeline': section = { type, heading: { ...title }, variant: 'list', items: [] }; break
    case 'diagram': section = { type, heading: { ...title }, body: { ...bi }, variant: 'impact' }; break
    case 'table': section = { type, heading: { ...title }, headers: [], rows: [] }; break
    case 'video': section = { type, heading: { ...title }, body: { ...bi }, poster: '', embedUrl: '', sourceUrl: '' }; break
    case 'cta': section = { type, heading: { ...title }, body: { ...bi }, primary: { label: { en: 'Learn more', bn: 'Learn more' }, href: '/contact' }, secondary: { label: { en: 'Contact us', bn: 'Contact us' }, href: '/contact' } }; break
    case 'noticeList': section = { type, heading: { ...title }, items: [] }; break
    case 'contact': section = { type, heading: { ...title }, address: { ...bi }, phones: [], emails: [], locations: [] }; break
    case 'donation': section = { type, heading: { ...title }, body: { ...bi } }; break
    case 'carousel': section = { type, heading: { ...title }, body: { ...bi }, presentation: 'collection', items: [] }; break
    case 'contentFeed': section = { type, heading: { ...title }, components: ['project'], items: [], columns: 3 }; break
    case 'reports': section = { type, heading: { ...title }, items: [] }; break
    default: section = { type: 'richText', heading: { ...title }, body: [{ ...bi }] }
  }
  section.visible = true
  section.sectionId = `section-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  section.contentCollection = { enabled: type === 'contentFeed', component: defaultCollectionComponent(type), maxItems: type === 'cta' || type === 'donation' ? 1 : 12, layout: layoutsForSection(type)[0], mobileLayout: 'auto', mobileColumns: 1, columns: 3, gap: 24, viewportItems: 3, ...(type === 'contentFeed' ? { showSearch: true, showCategoryFilter: true, showYearFilter: true } : {}) }
  section.buttonConfig = defaultButton(type === 'cta')
  return section as PageSection
}
function getBilingual(value: ExternalValue): Bilingual | null {
  if (typeof value === 'string') return { en: value, bn: value }
  if (value && typeof value === 'object' && !Array.isArray(value) && ('en' in value || 'bn' in value)) return { en: String((value as JsonObject).en ?? ''), bn: String((value as JsonObject).bn ?? '') }
  return null
}
function getStringPath(obj: JsonObject, path: string): string {
  const value = getPath(obj, path)
  return typeof value === 'string' ? value : ''
}
function moveItem<T>(items: T[], from: number, to: number) { const next = [...items]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next }

function BilingualInputs({ label, value, onChange, multiline = false }: { label: string; value: Bilingual; onChange: (value: Bilingual) => void; multiline?: boolean }) {
  return <div className="pb-bilingual grid min-w-0 grid-cols-1 gap-x-2.5 gap-y-2 [&>label]:text-sm [&>label]:font-semibold"><Label>{label}</Label>{multiline ? <Textarea rows={3} value={value.en} onChange={(e) => onChange({ en: e.target.value, bn: e.target.value })} /> : <Input value={value.en} onChange={(e) => onChange({ en: e.target.value, bn: e.target.value })} />}</div>
}


type FriendlyField = { key: string; label: string; kind: 'text' | 'textarea' | 'date' | 'url' | 'image' | 'document' | 'select' | 'bilingualLines'; bilingual?: boolean; options?: { value: string; label: string }[] }
const FRIENDLY_FIELDS: Partial<Record<Section['type'], { title: string; singular: string; fields: FriendlyField[] }>> = {
  cards: { title: 'Cards', singular: 'card', fields: [
    { key: 'title', label: 'Card title', kind: 'text', bilingual: true }, { key: 'body', label: 'Card description', kind: 'textarea', bilingual: true },
    { key: 'tag', label: 'Tag / category', kind: 'text', bilingual: true }, { key: 'href', label: 'Link / destination', kind: 'url' },
    { key: 'icon', label: 'Card icon (standard cards)', kind: 'select', options: [{ value: 'heart', label: 'Heart' }, { value: 'leaf', label: 'Leaf' }, { value: 'book', label: 'Book' }, { value: 'scale', label: 'Scale / rights' }, { value: 'users', label: 'People' }, { value: 'sun', label: 'Sun / climate' }, { value: 'droplets', label: 'Water' }, { value: 'briefcase', label: 'Briefcase / work' }, { value: 'coins', label: 'Coins / finance' }, { value: 'building', label: 'Building' }, { value: 'megaphone', label: 'Megaphone' }, { value: 'shield', label: 'Shield / values' }, { value: 'check', label: 'Check' }] },
    { key: 'image.src', label: 'Custom illustration image (overrides the selected artwork)', kind: 'image' }, { key: 'image.alt', label: 'Illustration alternative text', kind: 'text', bilingual: true },
    { key: 'chips', label: 'Highlights / chips (one per line in each language)', kind: 'bilingualLines' },
  ] },
  stats: { title: 'Statistics', singular: 'statistic', fields: [
    { key: 'value', label: 'Value (e.g. 25,000+)', kind: 'text' }, { key: 'label', label: 'Label', kind: 'text', bilingual: true }, { key: 'note', label: 'Supporting note', kind: 'text', bilingual: true }, { key: 'icon', label: 'Statistic icon', kind: 'select', options: [{ value: 'users', label: 'People' }, { value: 'briefcase', label: 'Briefcase' }, { value: 'home', label: 'Home / village' }, { value: 'building', label: 'Building' }, { value: 'heart', label: 'Heart' }, { value: 'leaf', label: 'Leaf' }, { value: 'coins', label: 'Coins' }, { value: 'shield', label: 'Shield' }] },
    { key: 'image.src', label: 'Custom statistic illustration image', kind: 'image' }, { key: 'image.alt', label: 'Illustration alternative text', kind: 'text', bilingual: true },
  ] },
  gallery: { title: 'Gallery images', singular: 'image', fields: [
    { key: 'src', label: 'Image', kind: 'image' }, { key: 'alt', label: 'Alternative text', kind: 'text', bilingual: true }, { key: 'caption', label: 'Caption', kind: 'text', bilingual: true },
  ] },
  timeline: { title: 'Timeline milestones', singular: 'milestone', fields: [
    { key: 'year', label: 'Year / date', kind: 'text' }, { key: 'title', label: 'Milestone title', kind: 'text', bilingual: true }, { key: 'body', label: 'Description', kind: 'textarea', bilingual: true }, { key: 'details', label: 'Highlights / details (one per line in each language)', kind: 'bilingualLines' },
  ] },
  noticeList: { title: 'Notices', singular: 'notice', fields: [
    { key: 'date', label: 'Notice date', kind: 'date' }, { key: 'title', label: 'Title', kind: 'text', bilingual: true }, { key: 'body', label: 'Description', kind: 'textarea', bilingual: true }, { key: 'href', label: 'Read more link', kind: 'url' },
  ] },
  carousel: { title: 'Carousel items', singular: 'item', fields: [
    { key: 'title', label: 'Title', kind: 'text', bilingual: true }, { key: 'body', label: 'Description', kind: 'textarea', bilingual: true }, { key: 'tag', label: 'Tag / category', kind: 'text', bilingual: true },
    { key: 'href', label: 'Destination link', kind: 'url' }, { key: 'image.src', label: 'Image', kind: 'image' }, { key: 'image.alt', label: 'Image alternative text', kind: 'text', bilingual: true }, 
  ] },
  reports: { title: 'Reports and downloads', singular: 'report', fields: [
    { key: 'title', label: 'Report title', kind: 'text', bilingual: true }, { key: 'description', label: 'Description', kind: 'textarea', bilingual: true }, { key: 'file', label: 'PDF attachment', kind: 'document' }, { key: 'publishedAt', label: 'Publication date', kind: 'date' }, { key: 'category', label: 'Category', kind: 'text', bilingual: true },
  ] },
}
function isJsonObject(value: ExternalValue): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function getPath(obj: JsonObject, path: string): JsonValue | undefined {
  let current: JsonValue | undefined = obj
  for (const key of path.split('.')) {
    if (!isJsonObject(current)) return undefined
    current = current[key]
  }
  return current
}
function setPath(obj: JsonObject, path: string, value: JsonValue): JsonObject {
  const keys = path.split('.').filter(Boolean)
  if (!keys.length) return obj
  const next: JsonObject = { ...obj }
  let target = next
  let source: JsonObject = obj
  for (const key of keys.slice(0, -1)) {
    const previous = source[key]
    const child: JsonObject = isJsonObject(previous) ? { ...previous } : {}
    target[key] = child
    target = child
    source = isJsonObject(previous) ? previous : {}
  }
  target[keys[keys.length - 1]] = value
  return next
}
function blankFriendlyItem(fields: FriendlyField[]) {
  let item: JsonObject = {}
  for (const field of fields) item = setPath(item, field.key, field.bilingual ? { en: '', bn: '' } : field.kind === 'bilingualLines' ? [] : field.kind === 'select' ? (field.options?.[0]?.value ?? '') : '')
  return item
}
function linesToBilingual(value: ExternalValue): Bilingual {
  const chips: ExternalValue[] = Array.isArray(value) ? value : []
  return { en: chips.map((value) => String(isJsonObject(value) ? value.en ?? '' : '')).join('\n'), bn: chips.map((value) => String(isJsonObject(value) ? value.bn ?? '' : '')).join('\n') }
}
function bilingualToLines(value: Bilingual): Bilingual[] {
  const en = value.en.split('\n')
  const bn = value.bn.split('\n')
  return Array.from({ length: Math.max(en.length, bn.length) }, (_, index) => ({ en: en[index]?.trim() ?? '', bn: bn[index]?.trim() ?? '' })).filter((item) => item.en || item.bn)
}
function FriendlyListEditor({ section, onChange }: { section: PageSection; onChange: (section: PageSection) => void }) {
  const config = FRIENDLY_FIELDS[section.type]
  const rawItems = (section as JsonObject).items
  const items: JsonObject[] = Array.isArray(rawItems) ? rawItems.filter(isJsonObject) : []
  const [expanded, setExpanded] = useState<number[]>(items.length ? [0] : [])
  if (!config) return null
  // Capture the narrowed configuration for callbacks; TypeScript does not
  // preserve the outer guard's narrowing for mutable closure references.
  const fields = config.fields
  const activeFields = section.type === 'cards'
    ? section.homeComponent === 'marquee'
      ? fields.filter((field) => field.key === 'title')
      : ['why', 'missionVisionValues'].includes(String(section.homeComponent || ''))
        ? fields.filter((field) => !['icon', 'chips'].includes(field.key))
        : ['developmentAreas', 'sectors'].includes(String(section.homeComponent || ''))
          ? fields.filter((field) => field.key !== 'icon')
        : fields
    : section.homeComponent === 'marquee'
      ? fields.filter((field) => field.key === 'title')
      : section.type === 'carousel' && section.homeComponent === 'hero'
        ? fields
        : fields
  // The first manual edit to a cards section changes ownership to Page Builder.
  // This prevents Portfolio/catalogue data from repopulating cards the editor removes.
  function commitItems(next: JsonObject[]) {
    onChange({
      ...section,
      ...(section.type === 'cards' ? { dataSource: 'manual' as const } : {}),
      items: next,
    } as PageSection)
  }
  function update(index: number, key: string, value: JsonValue) {
    const next = items.map((item, i) => i === index ? setPath(item, key, value) : item)
    commitItems(next)
  }
  function updateTypography(index: number, key: 'titleTypography' | 'bodyTypography', value: CmsTypography | undefined) {
    const next = items.map((item, i) => {
      if (i !== index) return item
      const updated = { ...item }
      if (value) updated[key] = value as unknown as JsonValue
      else delete updated[key]
      return updated
    })
    commitItems(next)
  }
  function add() {
    const next = [...items, blankFriendlyItem(activeFields)]
    commitItems(next); setExpanded((current) => [...current, next.length - 1])
  }
  function move(index: number, delta: number) {
    const next = [...items]; const target = index + delta
    if (target < 0 || target >= next.length) return
    const [item] = next.splice(index, 1); next.splice(target, 0, item)
    commitItems(next); setExpanded((current) => current.map((n) => n === index ? target : n === target ? index : n))
  }
  return <fieldset className={`${ARRAY_FIELDSET_CLASS} cms-friendly-list grid gap-2.5 mt-3.5`}><legend>{config.title}</legend>
    <p className="admin-small-note">Manage each item without JSON. Titles, descriptions, links, tags, icons and uploaded images are saved with this page and rendered on the public site.</p>
    <div className="cms-repeat-list grid gap-2">
      {items.map((item, index) => {
        const itemTitle = getPath(item, 'title') ?? getPath(item, 'label') ?? getPath(item, 'value') ?? getPath(item, 'year') ?? getPath(item, 'date')
        const bilingualTitle = getBilingual(itemTitle)
        const titleText = bilingualTitle
          ? (bilingualTitle.en || bilingualTitle.bn)
          : typeof itemTitle === 'string' || typeof itemTitle === 'number'
            ? itemTitle
            : ''
        const isOpen = expanded.includes(index)
        return <div className="cms-repeat-item min-w-0 overflow-hidden rounded-lg border border-border bg-card p-2.5 max-[480px]:p-2" key={`${section.type}-${index}`}>
          <div className={REPEAT_HEADER_CLASS}>
            <Button type="button" variant="ghost" aria-expanded={isOpen} className="cms-repeat-toggle flex min-h-10 min-w-0 items-center justify-start gap-2 rounded-md border-0 bg-transparent px-2.5 py-2 text-left text-foreground hover:bg-accent hover:text-accent-foreground" onClick={() => setExpanded((current) => isOpen ? current.filter((n) => n !== index) : [...current, index])}>
              {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}<strong className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-sm font-semibold">{index + 1}. {String(titleText || `${config.singular[0].toUpperCase()}${config.singular.slice(1)} ${index + 1}`)}</strong>
            </Button>
            <div className={REPEAT_ACTION_GROUP_CLASS} role="group" aria-label={`${config.singular} ${index + 1} actions`}>
              <Button type="button" size="sm" variant="outline" className={REPEAT_ACTION_CLASS} onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${config.singular} up`} title={`Move ${config.singular} up`}><ArrowUp size={14} /><span className="max-[700px]:hidden">Move up</span><span className="hidden max-[700px]:inline">Up</span></Button>
              <Button type="button" size="sm" variant="outline" className={REPEAT_ACTION_CLASS} onClick={() => move(index, 1)} disabled={index === items.length - 1} aria-label={`Move ${config.singular} down`} title={`Move ${config.singular} down`}><ArrowDown size={14} /><span className="max-[700px]:hidden">Move down</span><span className="hidden max-[700px]:inline">Down</span></Button>
              <Button type="button" size="sm" variant="outline" className={REPEAT_REMOVE_CLASS} onClick={() => { if (!confirm(`Remove ${config.singular} ${index + 1}?`)) return; commitItems(items.filter((_, i) => i !== index)); setExpanded((current) => current.filter((n) => n !== index).map((n) => n > index ? n - 1 : n)) }} aria-label={`Remove ${config.singular}`} title={`Remove ${config.singular}`}><Trash2 size={14} /><span>Remove</span></Button>
            </div>
          </div>
          {isOpen && <div className={`${FORM_GRID_CLASS} cms-friendly-fields p-3 min-w-0 [&_.cms-media-control]:col-span-full [&_.pb-bilingual]:grid-cols-2 [&_.pb-bilingual_textarea]:min-w-0 [&_.pb-bilingual_input]:min-w-0 max-[700px]:[&_.pb-bilingual]:grid-cols-1`}>
            {activeFields.map((field) => field.kind === 'bilingualLines'
              ? <div key={field.key} className="cms-span-2 col-span-2 max-[700px]:col-auto"><BilingualInputs label={field.label} value={linesToBilingual(getPath(item, field.key))} multiline onChange={(value) => update(index, field.key, bilingualToLines(value))} /></div>
              : field.bilingual
                ? <div key={field.key} className={field.kind === 'textarea' ? 'cms-span-2 col-[span_2] max-[700px]:col-auto' : ''}><BilingualInputs label={field.label} value={getBilingual(getPath(item, field.key)) ?? blankBi()} multiline={field.kind === 'textarea'} onChange={(value) => update(index, field.key, value)} /></div>
                : field.kind === 'image' || field.kind === 'document'
                  ? <div key={field.key} className="cms-span-2 col-span-2 max-[700px]:col-auto"><MediaField label={field.label} value={getStringPath(item, field.key)} onChange={(value) => update(index, field.key, value)} kind={field.kind === 'document' ? 'document' : 'image'} alt={String(getPath(item, 'title.en') ?? '')} /></div>
                  : field.kind === 'select'
                    ? field.key === 'illustration'
                      ? <div key={field.key} className="cms-illustration-editor grid grid-cols-[minmax(0,1fr)_6.5rem] gap-3 items-end max-[600px]:grid-cols-[minmax(0,1fr)_5.25rem] cms-span-2 col-span-2 max-[700px]:col-auto"><label className={FIELD_CLASS}><span>{field.label}</span><NativeSelect value={String(getPath(item, field.key) ?? '')} onChange={(e) => update(index, field.key, e.target.value)}>{(field.options ?? []).map((option) => <option key={option.value || 'automatic'} value={option.value}>{option.label}</option>)}</NativeSelect></label><div className="cms-illustration-editor-preview w-26 h-22 overflow-hidden border border-border rounded-md bg-muted [&_.cms-card-illustration]:h-full [&_.cms-card-illustration]:p-0.5 [&_.cms-card-illustration]:rounded-md max-[600px]:w-21 max-[600px]:h-20"><span className="cms-illustration-placeholder" aria-hidden="true" /></div></div>
                      : <label key={field.key} className={FIELD_CLASS}><span>{field.label}</span><NativeSelect value={String(getPath(item, field.key) ?? field.options?.[0]?.value ?? '')} onChange={(e) => update(index, field.key, e.target.value)}>{(field.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</NativeSelect></label>
                    : <label key={field.key} className={FIELD_CLASS}><span>{field.label}</span><Input type={field.kind === 'date' ? 'date' : 'text'} value={String(getPath(item, field.key) ?? '')} onChange={(e) => update(index, field.key, e.target.value)} placeholder={field.kind === 'url' ? '/community/example or https://…' : undefined} /></label>)}
          </div>}
          {isOpen && (section.type === 'cards' || section.type === 'carousel') && !section.homeComponent && <div className="grid min-w-0 gap-3 border-t border-border px-3 pb-3 pt-3">
            <CmsTypographyEditor value={normalizeCmsTypography(item.titleTypography)} onChange={(value) => updateTypography(index, 'titleTypography', value)} title={`Card ${index + 1} title typography`} />
            <CmsTypographyEditor value={normalizeCmsTypography(item.bodyTypography)} onChange={(value) => updateTypography(index, 'bodyTypography', value)} title={`Card ${index + 1} description typography`} />
            <p className="admin-small-note my-0">These settings affect only this card's title or description. Other cards remain unchanged.</p>
          </div>}
        </div>
      })}
      {!items.length && <div className={EMPTY_STATE_CLASS}>No items yet. Add the first {config.singular} below.</div>}
    </div>
    <Button type="button" className={ADD_ROW_CLASS} onClick={add}><Plus size={14} /> Add {config.singular}</Button>
  </fieldset>
}

function TableRowsEditor({ section, onChange }: { section: PageSection; onChange: (section: PageSection) => void }) {
  if (section.type !== 'table') return null
  const headers = Array.isArray(section.headers) ? section.headers : []
  const rows = Array.isArray(section.rows) ? section.rows : []
  const setHeaders = (next: Bilingual[]) => onChange({ ...section, headers: next, rows: rows.map((row) => Array.from({ length: next.length }, (_, i) => row[i] ?? blankBi())) })
  const setCell = (rowIndex: number, colIndex: number, value: Bilingual) => onChange({ ...section, rows: rows.map((row, r) => r === rowIndex ? row.map((cell, c) => c === colIndex ? value : cell) : row) })
  return <fieldset className={`${ARRAY_FIELDSET_CLASS} cms-friendly-list grid gap-2.5 mt-3.5 [&>legend]:text-sm`}><legend>Table columns and rows</legend>
    <div className="cms-friendly-table-columns grid gap-2.5 my-2.5 grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))]">{headers.map((header, i) => <div className="cms-repeat-item min-w-0 overflow-hidden rounded-lg border border-border bg-card p-2.5" key={`h-${i}`}><div className={REPEAT_HEADER_CLASS}><strong className="min-w-0 px-2 py-2 text-sm font-semibold text-foreground">Column {i + 1}</strong><div className={`${REPEAT_ACTION_GROUP_CLASS} cms-repeat-actions--single`} role="group" aria-label={`Column ${i + 1} actions`}><Button type="button" size="sm" variant="outline" className={REPEAT_REMOVE_CLASS} onClick={() => setHeaders(headers.filter((_, j) => j !== i))} aria-label="Remove column"><Trash2 size={14} /><span>Remove column</span></Button></div></div><div className="cms-friendly-cell p-2.5"><BilingualInputs label="Column heading" value={header} onChange={(value) => setHeaders(headers.map((h, j) => j === i ? value : h))} /></div></div>)}</div>
    <Button type="button" className={ADD_ROW_CLASS} onClick={() => setHeaders([...headers, blankBi()])}><Plus size={14} /> Add column</Button>
    <div className="cms-friendly-table-rows grid gap-2.5 my-2.5">{rows.map((row, ri) => <fieldset className={ARRAY_FIELDSET_CLASS} key={`row-${ri}`}><legend>Row {ri + 1}</legend><div className="cms-friendly-row-cells grid grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] gap-3">{headers.map((header, ci) => <div key={`cell-${ri}-${ci}`}><BilingualInputs label={header.en || header.bn || `Column ${ci + 1}`} value={row[ci] ?? blankBi()} onChange={(value) => setCell(ri, ci, value)} /></div>)}</div><div className={`${REPEAT_ACTION_GROUP_CLASS} cms-repeat-actions--single mt-3 w-max max-w-full max-[700px]:w-full`} role="group" aria-label={`Row ${ri + 1} actions`}><Button type="button" size="sm" variant="outline" className={REPEAT_REMOVE_CLASS} onClick={() => onChange({ ...section, rows: rows.filter((_, i) => i !== ri) } as PageSection)}><Trash2 size={14} /><span>Remove row</span></Button></div></fieldset>)}</div>
    <Button type="button" className={ADD_ROW_CLASS} onClick={() => onChange({ ...section, rows: [...rows, headers.map(() => blankBi())] } as PageSection)}><Plus size={14} /> Add row</Button>
  </fieldset>
}

function MobileShowcaseSettings({ section, onChange }: { section: PageSection; onChange: (section: PageSection) => void }) {
  return <fieldset className={ARRAY_FIELDSET_CLASS}>
    <legend>Mobile showcase layout</legend>
    <div className={FORM_GRID_CLASS}>
      <label className={FIELD_CLASS}><span>Mobile arrangement</span><NativeSelect value={section.mobileLayout ?? 'auto'} onChange={(event) => onChange({ ...section, mobileLayout: event.target.value as PageSection['mobileLayout'] })}>
        <option value="auto">Theme default</option><option value="grid">Grid</option><option value="carousel">Horizontal carousel</option><option value="list">Single-column list</option>
      </NativeSelect></label>
      <label className={FIELD_CLASS}><span>Columns on mobile</span><NativeSelect value={String(section.mobileColumns ?? 1)} disabled={(section.mobileLayout ?? 'auto') !== 'grid'} onChange={(event) => onChange({ ...section, mobileColumns: Number(event.target.value) as 1 | 2 })}>
        <option value="1">1 column</option><option value="2">2 columns</option>
      </NativeSelect></label>
    </div>
    <p className="admin-small-note">Applies below the mobile breakpoint. Existing desktop columns are unchanged.</p>
  </fieldset>
}

function SectionExtrasEditor({ section, onChange }: { section: PageSection; onChange: (section: PageSection) => void }) {
  const set = (key: string, value: ExternalValue) => onChange({ ...section, [key]: value } as PageSection)
  const isStandaloneServiceFeed = section.type === 'contentFeed' && !section.homeComponent
    && (section.contentCollection?.component === 'service' || section.components?.includes('service'))
  if (isStandaloneServiceFeed) {
    const motion: Required<ServiceMotionSettings> = {
      preset: section.serviceMotion?.preset ?? 'fly-in-fly-out',
      direction: section.serviceMotion?.direction ?? 'alternate',
      speed: section.serviceMotion?.speed ?? 'balanced',
    }
    const updateMotion = (patch: Partial<ServiceMotionSettings>) => onChange({ ...section, serviceMotion: { ...motion, ...patch } })
    return <fieldset className={`${ARRAY_FIELDSET_CLASS} mt-3`}>
      <legend>Service catalogue motion</legend>
      <p className="admin-small-note">This section is the source of truth for the public /services directory. Its published Service records, order, visibility and animation settings are rendered together. Adjust the collection in the Collection tab and the motion here; no duplicate catalogue is created.</p>
      <div className={FORM_GRID_CLASS}>
        <label className={FIELD_CLASS}><span>Entrance and context motion</span><NativeSelect value={motion.preset} onChange={(event) => updateMotion({ preset: event.target.value as ServiceMotionSettings['preset'] })}><option value="fly-in-fly-out">Fly-in / fly-out emphasis</option><option value="fade-scale">Fade and size emphasis</option><option value="none">No motion</option></NativeSelect></label>
        <label className={FIELD_CLASS}><span>Service panel direction</span><NativeSelect value={motion.direction} onChange={(event) => updateMotion({ direction: event.target.value as ServiceMotionSettings['direction'] })}><option value="alternate">Alternate left and right</option><option value="left">Enter from left</option><option value="right">Enter from right</option></NativeSelect></label>
        <label className={FIELD_CLASS}><span>Animation speed</span><NativeSelect value={motion.speed} onChange={(event) => updateMotion({ speed: event.target.value as ServiceMotionSettings['speed'] })}><option value="calm">Calm</option><option value="balanced">Balanced</option><option value="dynamic">Dynamic</option></NativeSelect></label>
      </div>
    </fieldset>
  }
  if (section.type === 'stats') return <>
    <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Statistics section introduction</legend>
      <BilingualInputs label="Supporting text beside statistics" value={section.introBody ?? blankBi()} multiline onChange={(introBody) => set('introBody', introBody)} />
    </fieldset>
    {section.homeComponent === 'growth' && <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Statistics data source</legend>
      <label className={FIELD_CLASS}><span>Card data source</span><NativeSelect value={section.dataSource === 'manual' || (!section.dataSource && section.contentCollection?.enabled !== true && Array.isArray(section.items) && section.items.length > 0) ? 'manual' : 'published-feed'} onChange={(e) => { const source = e.target.value as 'manual' | 'published-feed'; onChange({ ...section, dataSource: source, contentCollection: { ...(section.contentCollection ?? {}), enabled: source === 'published-feed', component: 'stat' } } as PageSection) }}><option value="published-feed">Synchronize published Statistics records</option><option value="manual">Use manually edited statistics</option></NativeSelect></label>
      <p className="admin-small-note">Published mode displays selected Statistics records from Site Content. Manual mode displays the statistics edited below.</p>
    </fieldset>}
  </>
  if (section.type === 'cards') {
    const headingText = (section.heading?.en ?? '').trim().toLowerCase()
    const cardItems = Array.isArray(section.items) ? section.items : []
    const isEnterpriseFeed = cardItems.some((item) => item.href?.startsWith('/business-profiles/') || item.href?.startsWith('/products-services/'))
    const isMissionStory = section.homeComponent === 'missionVisionValues'
    const isSectorSource = ['sectors', 'developmentAreas'].includes(String(section.homeComponent || ''))
    const hasLegacyManualCards = ['why', 'sectors', 'developmentAreas', 'missionVisionValues'].includes(String(section.homeComponent || ''))
      && !section.dataSource && section.contentCollection?.enabled !== true && cardItems.length > 0
    const isDevelopmentAreas = section.homeComponent === 'developmentAreas' || headingText === 'services and solutions'
    const isBrandedCardLayout = ['marquee', 'sectors', 'developmentAreas', 'why', 'missionVisionValues'].includes(String(section.homeComponent || ''))
    return <>
      {!isMissionStory && !isBrandedCardLayout && <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Card layout</legend><div className={FORM_GRID_CLASS}>
        <label className={FIELD_CLASS}><span>Columns (desktop)</span><NativeSelect value={String(section.columns ?? 3)} onChange={(e) => set('columns', Number(e.target.value) as 2 | 3 | 4)}><option value="2">2 columns</option><option value="3">3 columns</option><option value="4">4 columns</option></NativeSelect></label>
        {!isDevelopmentAreas && <label className={FIELD_CLASS}><span>Visual style</span><NativeSelect value={section.variant ?? 'default'} onChange={(e) => set('variant', e.target.value as 'default' | 'impact')}><option value="default">Standard cards</option><option value="impact">Impact cards</option></NativeSelect></label>}
      </div></fieldset>}
      {isEnterpriseFeed && <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Enterprise card source</legend>
        <label className={FIELD_CLASS}><span>Card data source</span><NativeSelect value={section.dataSource ?? 'published-feed'} onChange={(e) => set('dataSource', e.target.value as 'manual' | 'published-feed')}><option value="published-feed">Synchronize from published Enterprise Site Content</option><option value="manual">Use the cards edited above</option></NativeSelect></label>
        <p className="admin-small-note">Manual mode preserves these titles, descriptions, images, illustration choices and routes. Published-feed mode synchronizes from Site Content → Enterprises.</p>
      </fieldset>}
      {!isMissionStory && !isBrandedCardLayout && !section.contentCollection?.enabled && <MobileShowcaseSettings section={section} onChange={onChange} />}
      {section.homeComponent === 'why' && <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Why choose us card source</legend>
        <label className={FIELD_CLASS}><span>Card data source</span><NativeSelect value={section.dataSource === 'manual' ? 'manual' : 'published-feed'} onChange={(e) => { const source = e.target.value as 'manual' | 'published-feed'; onChange({ ...section, dataSource: source, contentCollection: { ...(section.contentCollection ?? {}), enabled: source === 'published-feed', component: 'reason' } } as PageSection) }}><option value="published-feed">Synchronize published Reasons records</option><option value="manual">Use manually edited cards</option></NativeSelect></label>
        <p className="admin-small-note">Published mode uses selected records from Site Content → Reasons. Manual mode uses the cards edited below. The public section displays only the selected source.</p>
      </fieldset>}
      {isSectorSource && <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Sector cards source</legend>
        <label className={FIELD_CLASS}><span>Card data source</span><NativeSelect value={section.dataSource === 'manual' ? 'manual' : 'published-feed'} onChange={(e) => { const source = e.target.value as 'manual' | 'published-feed'; onChange({ ...section, dataSource: source, contentCollection: { ...(section.contentCollection ?? {}), enabled: source === 'published-feed', component: 'service' } } as PageSection) }}><option value="published-feed">Build from published Services and their sectors</option><option value="manual">Use manually edited sector cards</option></NativeSelect></label>
        <p className="admin-small-note">Published-feed mode uses the selected Service records and their sector data. Manual mode displays the cards edited above. The public section follows this source selection.</p>
      </fieldset>}
      {isMissionStory && <>
        <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Mission, vision & values source</legend>
          <label className={FIELD_CLASS}><span>Card data source</span><NativeSelect value={section.dataSource === 'manual' ? 'manual' : 'portfolio-mvv'} onChange={(e) => { const source = e.target.value as 'manual' | 'portfolio-mvv'; onChange({ ...section, dataSource: source, contentCollection: { ...(section.contentCollection ?? {}), enabled: false } } as PageSection) }}><option value="portfolio-mvv">Synchronize from Portfolio settings</option><option value="manual">Use the cards edited above</option></NativeSelect></label>
          <p className="admin-small-note">Portfolio mode reads Mission, Vision and each approved value from Portfolio → About & values. Manual mode makes the cards edited above authoritative. The public section uses the same source selected here.</p>
        </fieldset>
        <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Scroll sequence options</legend><BilingualInputs label="Scroll hint" value={getBilingual((section as JsonObject).scrollHint) ?? { en: 'Keep scrolling', bn: 'Keep scrolling' }} onChange={(scrollHint) => set('scrollHint', scrollHint)} /></fieldset>
      </>}
    </>
  }
  if (section.type === 'gallery') return <><fieldset className={ARRAY_FIELDSET_CLASS}><legend>Gallery layout</legend><label className={FIELD_CLASS}><span>Columns (desktop)</span><NativeSelect value={String(section.columns ?? 3)} onChange={(e) => set('columns', Number(e.target.value) as 2 | 3 | 4)}><option value="2">2 columns</option><option value="3">3 columns</option><option value="4">4 columns</option></NativeSelect></label></fieldset>{!section.contentCollection?.enabled && <MobileShowcaseSettings section={section} onChange={onChange} />}</>
  if (section.type === 'timeline') return <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Timeline layout</legend><label className={FIELD_CLASS}><span>Presentation</span><NativeSelect value={section.variant ?? 'list'} onChange={(e) => set('variant', e.target.value as 'list' | 'journey')}><option value="list">Vertical timeline</option><option value="journey">Journey milestones</option></NativeSelect></label><p className="admin-small-note">Journey presentation places milestones along a connected horizontal sequence on larger screens and stacks them for mobile.</p></fieldset>
  if (section.type === 'carousel') {
    const headingText = (section.heading?.en ?? '').trim().toLowerCase()
    const isNewsRail = section.homeComponent === 'news' || section.homeComponent === 'stories' || section.homeComponent === 'newsFeed' || headingText === 'news from the field' || headingText === 'latest news'
    const isSuccessGallery = section.homeComponent === 'successStories'
    const isManagedLandingFeed = isNewsRail || isSuccessGallery
    const isHero = section.homeComponent === 'hero'
    return <>
      <fieldset className={ARRAY_FIELDSET_CLASS}><legend>{isNewsRail ? 'News rail settings' : isSuccessGallery ? 'Success stories gallery settings' : 'Carousel collection options'}</legend>
        {isHero && <p className="admin-small-note">This collection supplies the homepage hero image composition. Every slide image, alternative text, title, description and route is rendered in the hero gallery. Office and service-area locations are managed in Website Essentials.</p>}
        {isNewsRail && <><p className="admin-small-note">This is the animated News Rail. Add and manage its cards below; each card is a database-managed News record and links to /news/{'{news-slug}'}. Case studies are managed separately.</p><label className={FIELD_CLASS}><span>Maximum cards displayed</span><Input type="number" min={2} max={12} value={String((section as JsonObject).maxItems ?? section.contentCollection?.maxItems ?? 8)} onChange={(e) => { const maxItems = Math.max(2, Math.min(12, Number(e.target.value) || 8)); onChange({ ...section, maxItems, contentCollection: { ...(section.contentCollection ?? {}), maxItems } } as PageSection) }} /></label><LandingCollectionCardsEditor component="news" /></>}
        {isSuccessGallery && <><p className="admin-small-note">This is the image-first Case Studies Gallery. Add and manage its cards below; published case studies with an approved image appear here. Cards show only the image and title and link to /community/case-studies/{'{story-slug}'}.</p><label className={FIELD_CLASS}><span>Maximum cards displayed</span><Input type="number" min={2} max={12} value={String((section as JsonObject).maxItems ?? section.contentCollection?.maxItems ?? 8)} onChange={(e) => { const maxItems = Math.max(2, Math.min(12, Number(e.target.value) || 8)); onChange({ ...section, maxItems, contentCollection: { ...(section.contentCollection ?? {}), maxItems } } as PageSection) }} /></label><LandingCollectionCardsEditor component="success-story" /></>}
        {!isManagedLandingFeed && !isHero && <label className={FIELD_CLASS}><span>Presentation</span><NativeSelect value={section.presentation ?? 'collection'} onChange={(e) => set('presentation', e.target.value as 'collection' | 'scroller')}><option value="collection">Collection grid</option><option value="scroller">Animated horizontal scroller</option></NativeSelect></label>}
      </fieldset>
      {!isManagedLandingFeed && !isHero && !section.contentCollection?.enabled && <MobileShowcaseSettings section={section} onChange={onChange} />}
    </>
  }
  if (section.type === 'richText') return <fieldset className={ARRAY_FIELDSET_CLASS}><legend>{section.homeComponent === 'locations' ? 'Office locations data source' : 'Text section options'}</legend>
    {section.homeComponent === 'locations'
      ? <p className="admin-small-note">The public location cards use verified records from Settings → Website Essentials → Office and branch locations. Add, edit and geocode locations there; this Page Builder section controls its heading and introduction only. The optional locations PDF is also read from Website Essentials.</p>
      : <><div className={FORM_GRID_CLASS}><label className={FIELD_CLASS}><span>Image position</span><NativeSelect value={section.reverse ? 'reverse' : 'normal'} onChange={(e) => set('reverse', e.target.value === 'reverse')}><option value="normal">Image after text</option><option value="reverse">Image before text</option></NativeSelect></label></div>
        <MediaField label="Supporting image" value={section.image?.src ?? ''} alt={section.image?.alt?.en ?? section.heading?.en ?? ''} onChange={(src) => set('image', src ? { ...(section.image ?? { alt: section.heading ?? blankBi() }), src, kind: 'image' } : undefined)} helper="Optional image for this text section." />
      </>}
  </fieldset>
  if (section.type === 'video') return <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Video and poster</legend>
    <MediaField label="Poster / thumbnail image" value={section.poster ?? ''} onChange={(poster) => set('poster', poster)} />
    <div className={FORM_GRID_CLASS}><label className={FIELD_CLASS}><span>Video embed URL</span><Input value={section.embedUrl ?? ''} onChange={(e) => set('embedUrl', e.target.value)} placeholder="https://www.youtube.com/embed/…" /></label><label className={FIELD_CLASS}><span>Original video URL (optional)</span><Input value={section.sourceUrl ?? ''} onChange={(e) => set('sourceUrl', e.target.value)} placeholder="https://…" /></label></div>
  </fieldset>
  if (section.type === 'diagram') return <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Legacy section — no diagram renderer</legend><p className="admin-small-note">This legacy type has no implemented diagram visual. Convert it to a Rich text section to preserve its heading and body, or replace it with a supported Cards or Timeline section. No diagram preset is available for new pages.</p></fieldset>
  if (section.type === 'cta' || section.type === 'donation') return <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Call-to-action buttons</legend>
    <p className="admin-small-note">Use the shared “Buttons & destination routes” controls below to edit bilingual labels, visibility, internal routes, external URLs, anchor actions and secondary buttons. These controls are the single source of truth for the live section.</p>
  </fieldset>
  if (section.type === 'contact') {
    const lineList = (value: string[]) => (value ?? []).join('\n')
    const locations = section.locations ?? []
    return <fieldset className={ARRAY_FIELDSET_CLASS}><legend>Contact details and locations</legend>
      <BilingualInputs label="Address" value={section.address ?? blankBi()} multiline onChange={(address) => set('address', address)} />
      <div className={FORM_GRID_CLASS}><label className={FIELD_CLASS}><span>Phone numbers (one per line)</span><Textarea rows={3} value={lineList(section.phones ?? [])} onChange={(e) => set('phones', e.target.value.split('\n').map((x) => x.trim()).filter(Boolean))} /></label><label className={FIELD_CLASS}><span>Email addresses (one per line)</span><Textarea rows={3} value={lineList(section.emails ?? [])} onChange={(e) => set('emails', e.target.value.split('\n').map((x) => x.trim()).filter(Boolean))} /></label></div>
      <BilingualInputs label="Map link label" value={getBilingual((section as JsonObject).mapLabel) ?? blankBi()} onChange={(mapLabel) => set('mapLabel', mapLabel)} />
      <div className="cms-friendly-list grid gap-2.5 mt-3.5 min-w-0 [&>legend]:text-sm [&>legend]:font-semibold [&>legend]:px-1.5"><div className="portfolio-structured-list-top flex items-center justify-between gap-3 flex-wrap pb-2 border-b border-border [&>div]:grid [&>div]:gap-0.75 [&>div]:min-w-0 [&>div_strong]:text-sm [&>div_small]:text-xs [&>div_small]:leading-snug [&>div_small]:text-muted-foreground"><div><strong>Office and branch locations</strong><small>Provide verified branch details and the map search phrase for each location.</small></div><Button size="sm" variant="outline" onClick={() => set('locations', [...locations, { name: blankBi(), address: blankBi(), mapQuery: '', phone: '', email: '', kind: 'branch' }])}><Plus size={14} /> Add location</Button></div>
        {locations.map((location, index) => <div className="cms-repeat-item min-w-0 overflow-hidden rounded-lg border border-border bg-card p-2.5 max-[480px]:p-2" key={`location-${index}`}><div className={REPEAT_HEADER_CLASS}><strong className="min-w-0 px-2 py-2 text-sm font-semibold text-foreground">Location {index + 1}</strong><div className={`${REPEAT_ACTION_GROUP_CLASS} cms-repeat-actions--single`} role="group" aria-label={`Location ${index + 1} actions`}><Button type="button" size="sm" variant="outline" className={REPEAT_REMOVE_CLASS} onClick={() => set('locations', locations.filter((_, i) => i !== index))} aria-label="Remove location"><Trash2 size={14} /><span>Remove location</span></Button></div></div><div className="cms-friendly-fields p-3 min-w-0 [&_.cms-media-control]:col-span-full [&_.pb-bilingual]:grid-cols-2 [&_.pb-bilingual_textarea]:min-w-0 [&_.pb-bilingual_input]:min-w-0 max-[700px]:[&_.pb-bilingual]:grid-cols-1"><BilingualInputs label="Location name" value={location.name ?? blankBi()} onChange={(name) => set('locations', locations.map((l, i) => i === index ? { ...l, name } : l))} /><BilingualInputs label="Location address" value={location.address ?? blankBi()} multiline onChange={(address) => set('locations', locations.map((l, i) => i === index ? { ...l, address } : l))} /><div className={FORM_GRID_CLASS}><label className={FIELD_CLASS}><span>Map search phrase</span><Input value={location.mapQuery ?? ''} onChange={(e) => set('locations', locations.map((l, i) => i === index ? { ...l, mapQuery: e.target.value } : l))} /></label><label className={FIELD_CLASS}><span>Location type</span><NativeSelect value={location.kind ?? 'branch'} onChange={(e) => set('locations', locations.map((l, i) => i === index ? { ...l, kind: e.target.value as 'site' | 'branch' | 'footprint' } : l))}><option value="site">Head office</option><option value="branch">Branch office</option><option value="footprint">Project location</option></NativeSelect></label><label className={FIELD_CLASS}><span>Phone (optional)</span><Input value={location.phone ?? ''} onChange={(e) => set('locations', locations.map((l, i) => i === index ? { ...l, phone: e.target.value } : l))} /></label><label className={FIELD_CLASS}><span>Email (optional)</span><Input type="email" value={location.email ?? ''} onChange={(e) => set('locations', locations.map((l, i) => i === index ? { ...l, email: e.target.value } : l))} /></label></div></div></div>)}
      </div>
    </fieldset>
  }
  return null
}

function defaultSectionButton(section: PageSection): SectionButtonConfig {
  if (section.buttonConfig) return section.buttonConfig
  if (section.type === 'donation') return { ...defaultButton(true), href: '/contact' }
  if (section.type === 'cta') {
    const primary = section.primary ?? { label: { en: 'Learn more', bn: 'Learn more' }, href: '/contact' }
    const secondary = section.secondary
    return {
      ...defaultButton(true),
      mode: secondary ? 'both' : 'primary',
      label: primary.label ?? { en: 'Learn more', bn: 'Learn more' },
      href: primary.href ?? ('/contact'),
      secondaryLabel: secondary?.label ?? { en: 'Contact us', bn: 'Contact us' },
      secondaryHref: secondary?.href ?? '/contact',
    }
  }
  if (section.homeComponent === 'growth') return { ...defaultButton(true), label: { en: 'About us', bn: 'About us' }, href: '/about' }
  if (section.homeComponent === 'visaFeature' || section.homeComponent === 'visaAction') return { ...defaultButton(true), label: { en: 'Explore visa support', bn: 'Explore visa support' }, href: '/services/visa-processing' }
  if (section.homeComponent === 'workTogether') return { ...defaultButton(true), label: { en: 'Talk to our team', bn: 'Talk to our team' }, href: '#contact' }
  if (section.homeComponent === 'news' || section.homeComponent === 'stories' || section.homeComponent === 'newsFeed') return { ...defaultButton(true), label: { en: 'View all news', bn: 'View all news' }, href: '/news', action: 'route' }
  if (section.homeComponent === 'successStories') return { ...defaultButton(true), label: { en: 'View all case studies', bn: 'View all case studies' }, href: '/community/case-studies', action: 'route' }
  return defaultButton(false)
}

function HomepageTemplateFields({ section, onChange }: { section: PageSection; onChange: (section: PageSection) => void }) {
  const set = (key: string, value: ExternalValue) => onChange({ ...section, [key]: value } as PageSection)
  const field = (key: string) => {
    const value = (section as unknown as Record<string, unknown>)[key]
    if (Array.isArray(value)) return value.map((item) => {
      if (item && typeof item === 'object' && 'en' in item) return String((item as Record<string, unknown>).en ?? '')
      return String(item ?? '')
    }).join('\n')
    if (value && typeof value === 'object' && 'en' in value) return String((value as Record<string, unknown>).en ?? '')
    return String(value ?? '')
  }
  const textarea = (label: string, key: string, rows = 3) => <label className={FIELD_CLASS}><span>{label}</span><Textarea rows={rows} value={field(key)} onChange={(event) => set(key, event.target.value)} /></label>
  const input = (label: string, key: string) => <label className={FIELD_CLASS}><span>{label}</span><Input value={field(key)} onChange={(event) => set(key, event.target.value)} /></label>
  const biField = (label: string, key: string) => <BilingualInputs label={label} value={getBilingual((section as JsonObject)[key]) ?? blankBi()} onChange={(value) => set(key, value)} />
  const serviceMotion: Required<ServiceMotionSettings> = {
    preset: section.serviceMotion?.preset ?? 'fly-in-fly-out',
    direction: section.serviceMotion?.direction ?? 'alternate',
    speed: section.serviceMotion?.speed ?? 'balanced',
  }
  const setServiceMotion = (patch: Partial<ServiceMotionSettings>) => onChange({ ...section, serviceMotion: { ...serviceMotion, ...patch } })
  let content: ReactNode = null
  switch (section.homeComponent) {
    case 'hero':
      content = <><div className={FORM_GRID_CLASS}>{biField('Lead text', 'lead')}{biField('Floating card — first title', 'floatingTopTitle')}{biField('Floating card — first description', 'floatingTopBody')}{biField('Floating card — second title', 'floatingBottomTitle')}{biField('Floating card — second description', 'floatingBottomBody')}{biField('Hero visual caption', 'visualCaption')}{biField('Focus strip label', 'focusLabel')}{biField('Focus strip note', 'focusNote')}</div>{textarea('Hero proof points (one per line)', 'proofItems')}{textarea('Focus strip items (one per line)', 'focusItems')}</>
      break
    case 'visaFeature':
      content = <div className={FORM_GRID_CLASS}>{biField('Feature image stamp label', 'stampLabel')}{biField('Feature visual caption', 'visualCaption')}</div>
      break
    case 'about':
      content = <><div className={FORM_GRID_CLASS}>{biField('Image stamp — top line', 'stampTop')}{biField('Image stamp — second line', 'stampBottom')}{biField('Image stamp — lower line', 'stampNote')}{biField('Image caption', 'visualNote')}{biField('Mission label', 'missionLabel')}{biField('Text link label', 'actionLabel')}{input('Text link destination', 'actionHref')}</div></>
      break
    case 'services': case 'impactCards': case 'sectors': case 'developmentAreas': case 'operations': case 'community': case 'why': case 'missionVisionValues':
      content = <>{biField('Section supporting text', 'introBody')}{section.homeComponent === 'community' && <div className={FORM_GRID_CLASS}>{biField('Commitment heading', 'commitmentTitle')}{biField('Commitment description', 'commitmentBody')}</div>}{section.homeComponent === 'sectors' && biField('Sector item prefix', 'itemPrefix')}{(section.homeComponent === 'services' || section.homeComponent === 'impactCards') && <fieldset className={`${ARRAY_FIELDSET_CLASS} mt-3`}><legend>Service catalogue motion</legend><p className="admin-small-note">These controls are stored with this page section and drive the public service catalogue. Content remains visible when motion is disabled or reduced-motion is enabled.</p><div className={FORM_GRID_CLASS}><label className={FIELD_CLASS}><span>Entrance and context motion</span><NativeSelect value={serviceMotion.preset} onChange={(event) => setServiceMotion({ preset: event.target.value as ServiceMotionSettings['preset'] })}><option value="fly-in-fly-out">Fly-in / fly-out emphasis</option><option value="fade-scale">Fade and size emphasis</option><option value="none">No motion</option></NativeSelect></label><label className={FIELD_CLASS}><span>Service panel direction</span><NativeSelect value={serviceMotion.direction} onChange={(event) => setServiceMotion({ direction: event.target.value as ServiceMotionSettings['direction'] })}><option value="alternate">Alternate left and right</option><option value="left">Enter from left</option><option value="right">Enter from right</option></NativeSelect></label><label className={FIELD_CLASS}><span>Animation speed</span><NativeSelect value={serviceMotion.speed} onChange={(event) => setServiceMotion({ speed: event.target.value as ServiceMotionSettings['speed'] })}><option value="calm">Calm</option><option value="balanced">Balanced</option><option value="dynamic">Dynamic</option></NativeSelect></label></div></fieldset>}</>
      break
    case 'marquee':
      content = biField('Supporting text', 'introBody')
      break
    case 'locations':
      content = biField('Locations introduction', 'introBody')
      break
    case 'news': case 'successStories':
      content = biField('Feed introduction', 'introBody')
      break
    case 'workTogether':
      content = biField('Audience / service list', 'audienceLine')
      break
    case 'contact':
      content = <div className={FORM_GRID_CLASS}>{biField('Contact response promise', 'servicePromise')}{biField('Form label', 'formEyebrow')}{biField('Form description', 'formDescription')}</div>
      break
  }
  if (!content) return null
  return <fieldset className={`${ARRAY_FIELDSET_CLASS} mt-3.5`}><legend>Homepage visual content</legend><p className="admin-small-note">These fields control the existing People Pulse Global branded homepage layout. Change the text here; the original design and responsive layout remain intact.</p>{content}</fieldset>
}

function SectionCard({ section, index, total, pageSlug, isProjectsCatalogSection = false, duplicateComposition, onChange, onMove, onDuplicate, onRemove }: {
  section: PageSection; index: number; total: number; pageSlug: string; isProjectsCatalogSection?: boolean; duplicateComposition?: string; onChange: (section: PageSection) => void; onMove: (delta: number) => void; onDuplicate: () => void; onRemove: () => void
}) {
  const [rawJson, setRawJson] = useState(JSON.stringify(section, null, 2))
  const [jsonError, setJsonError] = useState('')
  const [editorTab, setEditorTab] = useState<'content' | 'collection' | 'actions' | 'typography' | 'design' | 'advanced'>('content')
  const type = section.type
  const isProjectsDatabaseSection = pageSlug === '/community' && isProjectsCatalogSection
  const legacyManualCardsSection = isLegacyManualLandingCardsSection(section)
  const manualCardsSection = (['why', 'missionVisionValues', 'sectors', 'developmentAreas'].includes(String(section.homeComponent || '')) && section.dataSource === 'manual') || legacyManualCardsSection
  const manualStatsSection = isManualStatsLandingSection(section)
  // published-feed was the old (incorrectly named) Portfolio sync value; preserve it as a legacy alias.
  const portfolioMissionSection = section.homeComponent === 'missionVisionValues' && section.dataSource !== 'manual' && !legacyManualCardsSection
  const collectionManaged = Boolean((section.contentCollection?.enabled && !manualCardsSection && !manualStatsSection && !portfolioMissionSection) || isProjectsDatabaseSection || section.type === 'contentFeed' || portfolioMissionSection)
  const bodyIsNotRenderedByLandingLayout = ['growth', 'marquee', 'services', 'impactCards', 'sectors', 'developmentAreas', 'operations', 'community', 'why', 'missionVisionValues', 'locations'].includes(String(section.homeComponent || ''))
  const commonChange = (key: string, value: ExternalValue) => onChange({ ...section, [key]: value } as PageSection)
  const heading = getBilingual((section as JsonObject).heading)
  const eyebrow = getBilingual((section as JsonObject).eyebrow)
  const bodyRaw = (section as JsonObject).body
  const body = getBilingual(bodyRaw) ?? (Array.isArray(bodyRaw) ? { en: bodyRaw.map((value: ExternalValue) => String(isJsonObject(value) ? value.en ?? '' : '')).join('\n'), bn: bodyRaw.map((value: ExternalValue) => String(isJsonObject(value) ? value.bn ?? '' : '')).join('\n') } : null)
  const button = defaultSectionButton(section)
  const editorId = `pb-section-${index}-editor`
  const dedicatedLandingCollection = ['hero', 'news', 'stories', 'newsFeed', 'successStories', 'locations', 'marquee', 'visaAction', 'workTogether', 'contact'].includes(String(section.homeComponent || ''))
  const canUseDatabaseCollection = !dedicatedLandingCollection && !portfolioMissionSection && !manualCardsSection && !manualStatsSection && (COLLECTION_SECTION_TYPES.has(section.type) || Boolean(section.contentCollection?.enabled) || section.type === 'contentFeed')
  const supportsButtonConfig = section.type === 'cta' || section.type === 'donation' || ['hero', 'growth', 'visaFeature', 'news', 'successStories', 'workTogether', 'visaAction'].includes(String(section.homeComponent || ''))
  const supportsSectionTypography = true
  const design: SectionDesign = section.design ?? {}
  const updateDesign = (patch: Partial<SectionDesign>) => commonChange('design', { ...design, ...patch })
  const selectableSectionTypes = SECTION_TYPES.includes(type) ? SECTION_TYPES : [...SECTION_TYPES, type]
  const setButton = (next: Partial<SectionButtonConfig>) => commonChange('buttonConfig', { ...button, ...next })

  function setBodyBoth(value: Bilingual) {
    const existing = (section as JsonObject).body
    if (Array.isArray(existing)) {
      const enLines = value.en.split('\n')
      const bnLines = value.bn.split('\n')
      const count = Math.max(enLines.length, bnLines.length)
      commonChange('body', Array.from({ length: count }, (_, i) => ({ en: enLines[i] ?? '', bn: bnLines[i] ?? '' })))
      return
    }
    commonChange('body', value)
  }

  function applyJson() {
    try {
      const parsed = JSON.parse(rawJson)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !VALID_SECTION_TYPES.includes(parsed.type)) throw new Error('The section must be a JSON object with a valid type.')
      onChange({ ...parsed, visible: parsed.visible !== false } as PageSection)
      setJsonError('')
      toast.success('Section JSON applied.')
    } catch (e) { setJsonError(e instanceof Error ? e.message : 'Invalid JSON.') }
  }

  return <Card className={`pb-section-card [&_.pb-office-locations-card]:mt-4 mb-1.5 border-l-3 border-sidebar-border overflow-visible ${section.visible === false ? 'pb-section-hidden' : ''}`}>
    <CardHeader><div className="pb-section-head flex items-center justify-between gap-2.5 max-[900px]:items-start max-[900px]:flex-col flex-wrap max-[720px]:flex-col">
      <div className="pb-section-title flex items-center justify-between gap-2.5 min-w-0 [&>div]:min-w-0 [&_svg]:text-muted-foreground [&_svg]:cursor-grab flex-1 [&_svg]:shrink-0 **:data-[slot=card-title]:text-base **:data-[slot=card-title]:leading-tight **:data-[slot=card-description]:text-xs max-[720px]:w-full"><div><CardTitle>{heading?.en || heading?.bn || `${type[0].toUpperCase()}${type.slice(1)} section ${index + 1}`}</CardTitle><CardDescription>Section {index + 1} of {total} · {type} · {section.visible === false ? 'Hidden' : 'Published'}{duplicateComposition ? ` · Duplicate ${duplicateComposition}` : ''}</CardDescription></div></div>
      <div className="pb-section-actions flex items-center justify-between gap-2.5 flex-wrap max-[900px]:justify-start flex-none **:data-[slot=button]:min-h-8 **:data-[slot=button]:px-2 **:data-[slot=button]:gap-1.25 **:data-[slot=button]:text-sm [&_[data-slot=button]_span]:inline max-[720px]:w-full max-[720px]:justify-start max-[720px]:**:data-[slot=button]:flex-1 max-[720px]:[&_[data-slot=button]_span]:inline max-[420px]:**:data-[slot=button]:min-w-0 max-[420px]:**:data-[slot=button]:px-1.5 max-[720px]:grid max-[720px]:grid-cols-2 max-[720px]:**:data-[slot=button]:justify-center max-[420px]:grid-cols-2 max-[420px]:**:data-[slot=button]:min-h-9 max-[420px]:**:data-[slot=button]:text-sm">
        <Button size="sm" variant="outline" onClick={() => onMove(-1)} disabled={index === 0} title="Move section up"><ArrowUp size={14} /><span>Up</span></Button>
        <Button size="sm" variant="outline" onClick={() => onMove(1)} disabled={index === total - 1} title="Move section down"><ArrowDown size={14} /><span>Down</span></Button>
        <Button size="sm" variant="outline" onClick={() => commonChange('visible', section.visible === false)} title={section.visible === false ? 'Show section' : 'Hide section'} aria-label={section.visible === false ? 'Show section' : 'Hide section'}>{section.visible === false ? <Eye size={14} /> : <EyeOff size={14} />}<span>{section.visible === false ? 'Show' : 'Hide'}</span></Button>
        <Button size="sm" variant="outline" onClick={onDuplicate} disabled={Boolean(section.homeComponent)} title={section.homeComponent ? 'This branded composition is unique on a page. Add a normal section instead.' : 'Duplicate section'} aria-label="Duplicate section"><Copy size={14} /><span>Duplicate</span></Button>
        <Button size="sm" variant="outline" className="cms-danger-outline text-destructive border-destructive/30" onClick={onRemove} title="Remove section" aria-label="Remove section"><Trash2 size={14} /><span>Remove</span></Button>
      </div>
    </div></CardHeader>
    <CardContent>
      <div className="pb-section-editor-tabs flex items-center gap-1.25 overflow-x-auto -mt-1 mb-3 pb-2 border-b border-border [&_button]:min-h-9 [&_button]:shrink-0 [&_button]:px-3 py-0 [&_button]:border [&_button]:rounded-md [&_button]:bg-transparent [&_button]:text-muted-foreground [&_button]:text-sm [&_button]:font-semibold [&_button]:cursor-pointer [&_button:hover]:bg-muted [&_button:hover]:text-foreground [&_button.active]:border-primary/35 [&_button.active]:bg-primary/10 [&_button.active]:text-primary max-[720px]:mt-0 max-[720px]:[&_button]:px-2.5" role="tablist" aria-label={`Section ${index + 1} editor areas`}>
        <Button type="button" id={`${editorId}-tab-content`} aria-controls={`${editorId}-panel-content`} role="tab" aria-selected={editorTab === 'content'} className={editorTab === 'content' ? 'active' : ''} onClick={() => setEditorTab('content')}>Content</Button>
        {canUseDatabaseCollection && <Button type="button" id={`${editorId}-tab-collection`} aria-controls={`${editorId}-panel-collection`} role="tab" aria-selected={editorTab === 'collection'} className={editorTab === 'collection' ? 'active' : ''} onClick={() => setEditorTab('collection')}>Collection</Button>}
        {supportsButtonConfig && <Button type="button" id={`${editorId}-tab-actions`} aria-controls={`${editorId}-panel-actions`} role="tab" aria-selected={editorTab === 'actions'} className={editorTab === 'actions' ? 'active' : ''} onClick={() => setEditorTab('actions')}>Actions & routes</Button>}
        {supportsSectionTypography && <Button type="button" id={`${editorId}-tab-typography`} aria-controls={`${editorId}-panel-typography`} role="tab" aria-selected={editorTab === 'typography'} className={editorTab === 'typography' ? 'active' : ''} onClick={() => setEditorTab('typography')}>Typography</Button>}
        <Button type="button" id={`${editorId}-tab-design`} aria-controls={`${editorId}-panel-design`} role="tab" aria-selected={editorTab === 'design'} className={editorTab === 'design' ? 'active' : ''} onClick={() => setEditorTab('design')}>Design & responsive</Button>
        <Button type="button" id={`${editorId}-tab-advanced`} aria-controls={`${editorId}-panel-advanced`} role="tab" aria-selected={editorTab === 'advanced'} className={editorTab === 'advanced' ? 'active' : ''} onClick={() => setEditorTab('advanced')}>Advanced</Button>
      </div>
      <div id={`${editorId}-panel-content`} className={SECTION_TAB_PANEL_CLASS} role="tabpanel" aria-labelledby={`${editorId}-tab-content`} hidden={editorTab !== 'content'}>
        <div className={`${FORM_GRID_CLASS} pb-section-grid mt-1.25`}>
          <label className={FIELD_CLASS}><span>Section content type</span><NativeSelect value={type} disabled={Boolean(section.homeComponent)} onChange={(e) => { const nextType = e.target.value as Section['type']; let next = blankSection(nextType, heading ?? blankBi()); next = { ...next, visible: section.visible !== false, buttonConfig: button, sectionId: section.sectionId }; const oldBody = (section as JsonObject).body; next = preserveSectionBody(next, oldBody); onChange(next) }}>{(section.homeComponent ? [type] : selectableSectionTypes).map((t) => <option key={t} value={t}>{t === 'diagram' ? 'diagram (legacy — convert to text)' : t === 'donation' ? 'donation (legacy — use CTA)' : t}</option>)}</NativeSelect></label>
          <label className={FIELD_CLASS}><span>Section visibility</span><NativeSelect value={section.visible === false ? 'hidden' : 'visible'} onChange={(e) => commonChange('visible', e.target.value === 'visible')}><option value="visible">Show on site</option><option value="hidden">Hide on site</option></NativeSelect></label>
          {pageSlug === '/about-us' && section.type === 'richText' && <label className={FIELD_CLASS}><span>Text content source</span><NativeSelect value={section.dataSource ?? 'manual'} onChange={(e) => commonChange('dataSource', e.target.value as 'manual' | 'portfolio-about')}><option value="manual">Use Page Builder text</option><option value="portfolio-about">Synchronize from Portfolio settings</option></NativeSelect><small className="admin-small-note">Manual is the default. Portfolio updates replace this section only when synchronization is explicitly selected.</small></label>}
          {pageSlug === '/careers' && section.type === 'noticeList' && <label className={FIELD_CLASS}><span>Job content source</span><NativeSelect value={section.dataSource ?? 'manual'} onChange={(e) => commonChange('dataSource', e.target.value as 'manual' | 'published-feed')}><option value="manual">Use manually edited notices</option><option value="published-feed">Synchronize published Job records</option></NativeSelect><small className="admin-small-note">The live Job collection replaces this section only when synchronization is selected.</small></label>}
          {heading && <div className="cms-span-2 col-span-2 max-[700px]:col-auto"><BilingualInputs label="Heading" value={heading} onChange={(v) => commonChange('heading', v)} /></div>}
          {eyebrow && <div className="cms-span-2 col-span-2 max-[700px]:col-auto"><BilingualInputs label="Eyebrow / label" value={eyebrow} onChange={(v) => commonChange('eyebrow', v)} /></div>}
          {body && !bodyIsNotRenderedByLandingLayout && !collectionManaged && section.type !== 'contentFeed' && <div className="cms-span-2 col-span-2 max-[700px]:col-auto"><BilingualInputs label="Body / description" value={body} multiline onChange={setBodyBoth} /></div>}
        </div>
        {(section.homeComponent !== 'news' && section.homeComponent !== 'stories' && section.homeComponent !== 'newsFeed' && section.homeComponent !== 'successStories' && !collectionManaged) && <FriendlyListEditor section={section} onChange={onChange} />}
        {!collectionManaged && <TableRowsEditor section={section} onChange={onChange} />}
        {isProjectsDatabaseSection && <p className="admin-small-note pb-projects-live-note my-0 mt-2 mb-3 px-3 py-2 border-l-3 border-primary bg-muted rounded-md">Project cards and uploaded images are loaded from published Project records in Site Content. The saved page layout intentionally does not duplicate those records in its manual items array; manage the live records in the Collection tab.</p>}
        <SectionExtrasEditor section={section} onChange={onChange} />
        <HomepageTemplateFields section={section} onChange={onChange} />
      </div>
      {canUseDatabaseCollection && <div id={`${editorId}-panel-collection`} className={SECTION_TAB_PANEL_CLASS} role="tabpanel" aria-labelledby={`${editorId}-tab-collection`} hidden={editorTab !== 'collection'}>
        {canUseDatabaseCollection
          ? <SectionCollectionEditor section={section} pageSlug={pageSlug} isProjectsCatalogSection={isProjectsCatalogSection} onChange={onChange} />
          : <div className={EMPTY_STATE_CLASS}>This section does not use a database collection.</div>}
      </div>}
      {supportsButtonConfig && <div id={`${editorId}-panel-actions`} className={SECTION_TAB_PANEL_CLASS} role="tabpanel" aria-labelledby={`${editorId}-tab-actions`} hidden={editorTab !== 'actions'}>
        <fieldset className="pb-button-settings mt-3.5 border-t border-sidebar-border pt-3 [&_summary]:text-sm [&_summary]:font-semibold [&_summary]:cursor-pointer [&_summary]:pt-0 pb-2.5"><legend>Buttons and destination routes</legend>
          <div className={FORM_GRID_CLASS}>
            <label className={FIELD_CLASS}><span>Show section button(s)</span><NativeSelect value={button.visible ? 'yes' : 'no'} onChange={(e) => setButton({ visible: e.target.value === 'yes' })}><option value="yes">Show</option><option value="no">Hide</option></NativeSelect></label>
            <label className={FIELD_CLASS}><span>Button type</span><NativeSelect value={button.mode} onChange={(e) => setButton({ mode: e.target.value as SectionButtonConfig['mode'] })}><option value="primary">Primary</option><option value="secondary">Secondary</option><option value="both">Primary + secondary</option></NativeSelect></label>
            {(button.mode === 'primary' || button.mode === 'both') && <label className={FIELD_CLASS}><span>Primary button style</span><NativeSelect value={button.primaryVariant ?? 'primary'} onChange={(e) => setButton({ primaryVariant: e.target.value as SectionButtonConfig['primaryVariant'] })}><option value="primary">Theme primary</option><option value="accent">Accent</option><option value="ghost">Ghost</option><option value="outline">Outline</option><option value="outline-light">Light outline</option></NativeSelect></label>}
            {(button.mode === 'secondary' || button.mode === 'both') && <label className={FIELD_CLASS}><span>Secondary button style</span><NativeSelect value={button.secondaryVariant ?? 'outline'} onChange={(e) => setButton({ secondaryVariant: e.target.value as SectionButtonConfig['secondaryVariant'] })}><option value="primary">Theme primary</option><option value="accent">Accent</option><option value="ghost">Ghost</option><option value="outline">Outline</option><option value="outline-light">Light outline</option></NativeSelect></label>}
            <div className="cms-span-2 col-span-2 max-[700px]:col-auto"><BilingualInputs label={button.mode === 'secondary' ? 'Button title' : 'Primary button title'} value={button.mode === 'secondary' ? (button.secondaryLabel ?? button.label) : button.label} onChange={(label) => setButton(button.mode === 'secondary' ? { secondaryLabel: label } : { label })} /></div>
            <label className={FIELD_CLASS}><span>{button.mode === 'secondary' ? 'Button action' : 'Primary action'}</span><NativeSelect value={(button.mode === 'secondary' ? button.secondaryAction : button.action) || 'route'} onChange={(e) => setButton(button.mode === 'secondary' ? { secondaryAction: e.target.value as SectionButtonConfig['secondaryAction'] } : { action: e.target.value as SectionButtonConfig['action'] })}><option value="route">Internal route</option><option value="external">External URL</option><option value="anchor">Page anchor</option></NativeSelect></label>
            <label className={FIELD_CLASS}><span>{button.mode === 'secondary' ? 'Button destination / route' : 'Primary destination / route'}</span><Input value={button.mode === 'secondary' ? (button.secondaryHref ?? button.href) : button.href} onChange={(e) => setButton(button.mode === 'secondary' ? { secondaryHref: e.target.value } : { href: e.target.value })} placeholder="/contact or https://…" /></label>
            {button.mode === 'both' && <><div className="cms-span-2 col-span-2 max-[700px]:col-auto"><BilingualInputs label="Secondary button title" value={button.secondaryLabel ?? blankBi()} onChange={(secondaryLabel) => setButton({ secondaryLabel })} /></div><label className={FIELD_CLASS}><span>Secondary action</span><NativeSelect value={button.secondaryAction || 'route'} onChange={(e) => setButton({ secondaryAction: e.target.value as SectionButtonConfig['secondaryAction'] })}><option value="route">Internal route</option><option value="external">External URL</option><option value="anchor">Page anchor</option></NativeSelect></label><label className={FIELD_CLASS}><span>Secondary destination / route</span><Input value={button.secondaryHref ?? ''} onChange={(e) => setButton({ secondaryHref: e.target.value })} placeholder="/community or https://…" /></label></>}
          </div>
        </fieldset>
      </div>}
      {supportsSectionTypography && <div id={`${editorId}-panel-typography`} className={SECTION_TAB_PANEL_CLASS} role="tabpanel" aria-labelledby={`${editorId}-tab-typography`} hidden={editorTab !== 'typography'}>
        <CmsTypographyEditor value={section.typography} onChange={(typography) => commonChange('typography', typography)} title="Section typography" />
        <CmsTypographyEditor value={section.eyebrowTypography} onChange={(typography) => commonChange('eyebrowTypography', typography)} title="Section eyebrow / label typography" />
        <CmsTypographyEditor value={section.headingTypography} onChange={(typography) => commonChange('headingTypography', typography)} title="Section heading typography" />
        <CmsTypographyEditor value={section.bodyTypography} onChange={(typography) => commonChange('bodyTypography', typography)} title="Section body / description typography" />
        <p className="admin-small-note">Use the section controls for the whole section, or the separate eyebrow, heading and body controls for individual text roles. Card title and description controls are available inside each card item. Text colours are adjusted only as needed for readable contrast in light and dark modes.</p>
      </div>}
      <div id={`${editorId}-panel-design`} className={SECTION_TAB_PANEL_CLASS} role="tabpanel" aria-labelledby={`${editorId}-tab-design`} hidden={editorTab !== 'design'}>
        <fieldset className={ARRAY_FIELDSET_CLASS}>
          <legend>Section dimensions and layout</legend>
          <div className={FORM_GRID_CLASS}>
            <label className={FIELD_CLASS}><span>Content width</span><NativeSelect value={design.width ?? 'default'} onChange={(e) => updateDesign({ width: e.target.value as SectionDesign['width'] })}><option value="default">Theme default</option><option value="narrow">Narrow</option><option value="standard">Standard</option><option value="wide">Wide</option><option value="full">Full width</option></NativeSelect></label>
            <label className={FIELD_CLASS}><span>Maximum content width (px)</span><Input type="number" min="320" max="2400" value={String(design.maxWidth ?? '')} placeholder="Theme default" onChange={(e) => updateDesign({ maxWidth: e.target.value === '' ? undefined : Math.max(320, Math.min(2400, Number(e.target.value) || 320)) })} /></label>
            <label className={FIELD_CLASS}><span>Minimum section height (px)</span><Input type="number" min="0" max="1600" value={String(design.minHeight ?? '')} placeholder="Content height" onChange={(e) => updateDesign({ minHeight: e.target.value === '' ? undefined : Math.max(0, Math.min(1600, Number(e.target.value) || 0)) })} /></label>
            <label className={FIELD_CLASS}><span>Text alignment</span><NativeSelect value={design.textAlign ?? 'left'} onChange={(e) => updateDesign({ textAlign: e.target.value as SectionDesign['textAlign'] })}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></NativeSelect></label>
          </div>
        </fieldset>
        <fieldset className={ARRAY_FIELDSET_CLASS}>
          <legend>Spacing (px)</legend>
          <div className={FORM_GRID_CLASS}>
            {([['paddingTop', 'Top padding'], ['paddingBottom', 'Bottom padding'], ['paddingInline', 'Side padding'], ['marginTop', 'Top margin'], ['marginBottom', 'Bottom margin'], ['gap', 'Component gap']] as const).map(([key, label]) => <label className={FIELD_CLASS} key={key}><span>{label}</span><Input type="number" min="0" max="400" value={String(design[key] ?? '')} placeholder="Theme default" onChange={(e) => updateDesign({ [key]: e.target.value === '' ? undefined : Math.max(0, Math.min(400, Number(e.target.value) || 0)) })} /></label>)}
          </div>
        </fieldset>
        <fieldset className={ARRAY_FIELDSET_CLASS}>
          <legend>Mobile layout overrides (optional)</legend>
          <p className="admin-small-note mb-3">Set mobile-only values when the desktop layout needs a different arrangement. Blank fields inherit the desktop or template setting.</p>
          <div className={FORM_GRID_CLASS}>
            <label className={FIELD_CLASS}><span>Mobile content width</span><NativeSelect value={design.mobileWidth ?? ''} onChange={(e) => updateDesign({ mobileWidth: (e.target.value || undefined) as SectionDesign['mobileWidth'] })}><option value="">Inherit</option><option value="full">Full width</option><option value="contained">Contained</option></NativeSelect></label>
            <label className={FIELD_CLASS}><span>Mobile max width (px)</span><Input type="number" min="280" max="960" value={String(design.mobileMaxWidth ?? '')} placeholder="Inherit" onChange={(e) => updateDesign({ mobileMaxWidth: e.target.value === '' ? undefined : Math.max(280, Math.min(960, Number(e.target.value) || 280)) })} /></label>
            <label className={FIELD_CLASS}><span>Mobile minimum height (px)</span><Input type="number" min="0" max="1000" value={String(design.mobileMinHeight ?? '')} placeholder="Inherit" onChange={(e) => updateDesign({ mobileMinHeight: e.target.value === '' ? undefined : Math.max(0, Math.min(1000, Number(e.target.value) || 0)) })} /></label>
            <label className={FIELD_CLASS}><span>Mobile text alignment</span><NativeSelect value={design.mobileTextAlign ?? ''} onChange={(e) => updateDesign({ mobileTextAlign: (e.target.value || undefined) as SectionDesign['mobileTextAlign'] })}><option value="">Inherit</option><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></NativeSelect></label>
            {([['mobilePaddingTop', 'Top padding'], ['mobilePaddingBottom', 'Bottom padding'], ['mobilePaddingInline', 'Side padding'], ['mobileMarginTop', 'Top margin'], ['mobileMarginBottom', 'Bottom margin'], ['mobileGap', 'Component gap']] as const).map(([key, label]) => <label className={FIELD_CLASS} key={key}><span>{label} (px)</span><Input type="number" min="0" max="240" value={String(design[key] ?? '')} placeholder="Inherit" onChange={(e) => updateDesign({ [key]: e.target.value === '' ? undefined : Math.max(0, Math.min(key === 'mobileGap' ? 120 : 240, Number(e.target.value) || 0)) })} /></label>)}
            <label className={FIELD_CLASS}><span>Mobile card/grid columns</span><NativeSelect value={design.mobileColumns ? String(design.mobileColumns) : ''} onChange={(e) => updateDesign({ mobileColumns: e.target.value ? Number(e.target.value) as 1 | 2 : undefined })}><option value="">Inherit</option><option value="1">One column</option><option value="2">Two columns</option></NativeSelect></label>
          </div>
        </fieldset>
        <fieldset className={ARRAY_FIELDSET_CLASS}>
          <legend>Colours and surfaces</legend>
          <div className={FORM_GRID_CLASS}>
            <label className={FIELD_CLASS}><span>Background (light mode)</span><Input type="color" value={design.backgroundColor ?? '#ffffff'} onChange={(e) => updateDesign({ backgroundColor: e.target.value })} /></label>
            <label className={FIELD_CLASS}><span>Background (dark mode)</span><Input type="color" value={design.backgroundColorDark ?? '#172630'} onChange={(e) => updateDesign({ backgroundColorDark: e.target.value })} /></label>
            <label className={FIELD_CLASS}><span>Text colour (light mode)</span><Input type="color" value={design.textColor ?? '#263c49'} onChange={(e) => updateDesign({ textColor: e.target.value })} /></label>
            <label className={FIELD_CLASS}><span>Text colour (dark mode)</span><Input type="color" value={design.textColorDark ?? '#e7eef2'} onChange={(e) => updateDesign({ textColorDark: e.target.value })} /></label>
            <label className={FIELD_CLASS}><span>Border colour</span><Input type="color" value={design.borderColor ?? '#d7e3ea'} onChange={(e) => updateDesign({ borderColor: e.target.value })} /></label>
            <label className={FIELD_CLASS}><span>Border width (px)</span><Input type="number" min="0" max="12" value={String(design.borderWidth ?? '')} placeholder="0" onChange={(e) => updateDesign({ borderWidth: e.target.value === '' ? undefined : Math.max(0, Math.min(12, Number(e.target.value) || 0)) })} /></label>
            <label className={FIELD_CLASS}><span>Corner radius (px)</span><Input type="number" min="0" max="64" value={String(design.borderRadius ?? '')} placeholder="Theme default" onChange={(e) => updateDesign({ borderRadius: e.target.value === '' ? undefined : Math.max(0, Math.min(64, Number(e.target.value) || 0)) })} /></label>
            <label className={FIELD_CLASS}><span>Shadow</span><NativeSelect value={design.shadow ?? 'none'} onChange={(e) => updateDesign({ shadow: e.target.value as SectionDesign['shadow'] })}><option value="none">None</option><option value="soft">Soft</option><option value="medium">Medium</option><option value="strong">Strong</option></NativeSelect></label>
            <label className={FIELD_CLASS}><span>Overflow</span><NativeSelect value={design.overflow ?? 'visible'} onChange={(e) => updateDesign({ overflow: e.target.value as SectionDesign['overflow'] })}><option value="visible">Visible</option><option value="hidden">Hidden</option><option value="clip">Clip</option></NativeSelect></label>
          </div>
        </fieldset>
        <fieldset className={ARRAY_FIELDSET_CLASS}>
          <legend>Responsive visibility and motion</legend>
          <div className={FORM_GRID_CLASS}>
            <label className={FIELD_CLASS}><span>Mobile visibility</span><NativeSelect value={design.hideOnMobile ? 'hide' : 'show'} onChange={(e) => updateDesign({ hideOnMobile: e.target.value === 'hide' })}><option value="show">Show on mobile</option><option value="hide">Hide on mobile</option></NativeSelect></label>
            <label className={FIELD_CLASS}><span>Desktop visibility</span><NativeSelect value={design.hideOnDesktop ? 'hide' : 'show'} onChange={(e) => updateDesign({ hideOnDesktop: e.target.value === 'hide' })}><option value="show">Show on desktop</option><option value="hide">Hide on desktop</option></NativeSelect></label>
            <label className={FIELD_CLASS}><span>Entrance animation</span><NativeSelect value={design.animation ?? 'none'} onChange={(e) => updateDesign({ animation: e.target.value as SectionDesign['animation'] })}><option value="none">None</option><option value="fade">Fade</option><option value="fade-up">Fade and rise</option><option value="slide-left">Slide from left</option><option value="slide-right">Slide from right</option><option value="scale">Scale in</option></NativeSelect></label>
            <label className={FIELD_CLASS}><span>Animation duration (ms)</span><Input type="number" min="100" max="3000" value={String(design.animationDuration ?? 600)} onChange={(e) => updateDesign({ animationDuration: Math.max(100, Math.min(3000, Number(e.target.value) || 600)) })} /></label>
            <label className={FIELD_CLASS}><span>Animation delay (ms)</span><Input type="number" min="0" max="2000" value={String(design.animationDelay ?? 0)} onChange={(e) => updateDesign({ animationDelay: Math.max(0, Math.min(2000, Number(e.target.value) || 0)) })} /></label>
          </div>
          <p className="admin-small-note">These properties are stored on this section and applied by the public renderer. Reduced-motion preferences disable entrance animation without hiding content.</p>
        </fieldset>
      </div>
      <div id={`${editorId}-panel-advanced`} className={SECTION_TAB_PANEL_CLASS} role="tabpanel" aria-labelledby={`${editorId}-tab-advanced`} hidden={editorTab !== 'advanced'}>
        <fieldset className="pb-json-settings mt-3.5 border-t border-sidebar-border pt-3 [&_summary]:text-sm [&_summary]:font-semibold [&_summary]:cursor-pointer [&_summary]:pt-0 pb-2.5"><legend>Advanced technical data</legend><p className="admin-small-note">Use this only for properties not covered by the visual editor. Invalid JSON is rejected before applying changes.</p><Textarea className="pb-json-area font-mono text-sm leading-normal whitespace-pre overflow-auto" rows={12} spellCheck={false} value={rawJson} onChange={(e) => setRawJson(e.target.value)} /><div className="pb-json-foot flex items-center justify-between gap-2.5 mt-2"><small className="cms-slug-taken text-destructive">{jsonError}</small><Button variant="outline" size="sm" onClick={applyJson}>Apply JSON</Button></div></fieldset>
      </div>
    </CardContent>
  </Card>
}

function lockedLandingCollectionComponent(homeComponent?: LandingComponentKey): ContentComponent | undefined {
  const map: Partial<Record<LandingComponentKey, ContentComponent>> = { growth: 'stat', services: 'service', operations: 'operation', community: 'project', why: 'reason', sectors: 'service', impactCards: 'service', developmentAreas: 'service' }
  return homeComponent ? map[homeComponent] : undefined
}

function SectionCollectionEditor({ section, pageSlug, isProjectsCatalogSection = false, onChange }: { section: PageSection; pageSlug: string; isProjectsCatalogSection?: boolean; onChange: (section: PageSection) => void }) {
  const sectionData = section as PageSection & { collectionKind?: string; heading?: Bilingual; dataSource?: string }
  const headingText = `${sectionData.heading?.en || ''} ${sectionData.heading?.bn || ''}`.toLowerCase()
  const isCanonicalProjectsCollection = pageSlug === '/community' && sectionData.dataSource !== 'manual' && (
    isProjectsCatalogSection
    || isProjectsCollectionMarker(section)
    || /community/.test(headingText)
  )
  const suggestedComponent = (section.type === 'contentFeed' ? section.components?.[0] : undefined) as ContentComponent | undefined
  const defaultConfig = { enabled: section.type === 'contentFeed' || isCanonicalProjectsCollection, component: suggestedComponent ?? defaultCollectionComponent(section.type, section.homeComponent), maxItems: 12, layout: section.type === 'carousel' ? 'carousel' as const : section.type === 'gallery' ? 'masonry' as const : 'grid' as const, mobileLayout: 'auto' as const, mobileColumns: 1 as const, columns: 3 as const, gap: 24, viewportItems: 3, showSearch: true, showCategoryFilter: true, showYearFilter: true }
  const storedCollection = section.contentCollection
  const useLandingSuggestion = Boolean(section.homeComponent && storedCollection?.enabled !== true && !Array.isArray(storedCollection?.selectedRecordIds))
  const legacyManualCards = isLegacyManualLandingCardsSection(section)
  const manualStatsSection = isManualStatsLandingSection(section)
  const databaseRequiredLanding = (['growth', 'services', 'impactCards', 'operations', 'community'].includes(String(section.homeComponent || ''))
      && !manualStatsSection)
    || (['why', 'sectors', 'developmentAreas'].includes(String(section.homeComponent || '')) && section.dataSource !== 'manual' && !legacyManualCards)
  const requestedComponent = isCanonicalProjectsCollection ? 'project' as ContentComponent : useLandingSuggestion ? defaultCollectionComponent(section.type, section.homeComponent) : storedCollection?.component ?? suggestedComponent ?? defaultConfig.component
  const safeComponentCandidate = lockedLandingCollectionComponent(section.homeComponent) ?? requestedComponent
  const safeComponent = PPG_CONTENT_COMPONENTS.includes(safeComponentCandidate) ? safeComponentCandidate : defaultCollectionComponent(section.type, section.homeComponent)
  const config = {
    ...defaultConfig,
    ...(storedCollection ?? {}),
    enabled: isCanonicalProjectsCollection || section.type === 'contentFeed' || databaseRequiredLanding ? true : storedCollection?.enabled ?? defaultConfig.enabled,
    component: safeComponent,
  }
  const [items, setItems] = useState<ContentRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<ContentRecord | null | 'new'>(null)
  const [collectionQuery, setCollectionQuery] = useState('')
  const refresh = useCallback(() => {
    if (!config.enabled) {
      setItems([])
      return Promise.resolve()
    }
    setLoading(true)
    // This is a picker for the site's entire content catalogue, not only records
    // already assigned to the current page. Inclusion is stored per section below.
    return listContent(config.component)
      .then((all) => setItems(all))
      .catch((cause: unknown) => toast.error(cause instanceof Error ? cause.message : 'Unable to load this section collection.'))
      .finally(() => setLoading(false))
  }, [config.enabled, config.component])
  useEffect(() => {
    if (!config.enabled) return

    let cancelled = false
    listContent(config.component)
      .then((all) => {
        if (!cancelled) setItems(all)
      })
      .catch((cause: unknown) => {
        if (!cancelled) toast.error(cause instanceof Error ? cause.message : 'Unable to load this section collection.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [config.enabled, config.component])
  const setConfig = (patch: Partial<typeof config>) => {
    const nextConfig = { ...config, ...patch }
    if (section.type === 'contentFeed') {
      nextConfig.enabled = true
      onChange({ ...section, components: [nextConfig.component], contentCollection: nextConfig })
      return
    }
    onChange({ ...section, contentCollection: nextConfig })
  }
  const selectableComponents = PPG_CONTENT_COMPONENTS
  const contentPage = FIXED_CONTENT_PARENT[config.component] || (pageSlug === '/' ? getDefaultContentParent(config.component) : pageSlug) || '/'
  const layoutOptions = layoutsForSection(section.type)
  const brandedCollectionComponent: Partial<Record<LandingComponentKey, ContentComponent>> = { growth: 'stat', services: 'service', operations: 'operation', community: 'project', why: 'reason', sectors: 'service', impactCards: 'service', developmentAreas: 'service' }
  const lockedCollectionComponent = section.homeComponent ? brandedCollectionComponent[section.homeComponent] : undefined
  const usesBrandedLandingLayout = ['growth', 'services', 'operations', 'community', 'why', 'missionVisionValues', 'sectors', 'impactCards', 'developmentAreas'].includes(String(section.homeComponent || ''))
  const selectedLayout = layoutOptions.includes(config.layout) ? config.layout : layoutOptions[0]
  const mobileLayoutOptions = ['auto', ...layoutOptions.filter((layout) => layout !== 'masonry')] as Array<'auto' | 'grid' | 'carousel' | 'list'>
  const selectedMobileLayout = mobileLayoutOptions.includes(config.mobileLayout) ? config.mobileLayout : 'auto'
  const usesMobileGrid = selectedMobileLayout === 'grid' || (selectedMobileLayout === 'auto' && selectedLayout === 'grid')
  const singleRecordSection = section.type === 'cta' || section.type === 'donation'
  const heading = (section as JsonObject).heading as Bilingual | undefined
  const selectedIds = new Set<number>(Array.isArray(config.selectedRecordIds)
    ? config.selectedRecordIds
    : items.filter((item) => {
        if (item.status !== 'published') return false
        const assignedPage = FIXED_CONTENT_PARENT[item.component] || item.values.routeParent || getDefaultContentParent(item.component)
        return isCanonicalProjectsCollection || assignedPage === contentPage
      }).map((item) => item.id))
  const visibleItems = items.filter((item) => {
    const query = collectionQuery.trim().toLocaleLowerCase()
    if (!query) return true
    return [item.values.title_en, item.values.title_bn, item.slug, item.values.summary_en, item.values.summary_bn]
      .some((value) => String(value || '').toLocaleLowerCase().includes(query))
  })
  const toggleRecord = (recordId: number, included: boolean) => {
    const next = new Set(selectedIds)
    if (included) next.add(recordId)
    else next.delete(recordId)
    setConfig({ selectedRecordIds: [...next] })
  }
  const selectedCount = items.filter((item) => selectedIds.has(item.id)).length
  return <fieldset className={ARRAY_FIELDSET_CLASS}>
    <legend>Site content collection</legend>
    <p className="admin-small-note">Connect this section to an approved People Pulse Global Site Content type. Select published records to show in this section. Records can be reused on multiple pages; the selection does not publish, hide or delete the underlying Site Content records.</p>
    <div className={FORM_GRID_CLASS}>
      {isCanonicalProjectsCollection
        ? <div className={FIELD_CLASS}><span>Connect Site Content</span><p className="admin-small-note">Enabled automatically for the canonical Projects page. Published Project records supply this section&apos;s cards and uploaded images.</p></div>
        : section.type === 'contentFeed' || ['services', 'impactCards', 'operations', 'community'].includes(String(section.homeComponent || ''))
          ? <div className={FIELD_CLASS}><span>Connect Site Content</span><p className="admin-small-note">This PPG section is database-backed by design. Manage its published records below; manual fallback content is not rendered by this layout.</p></div>
          : <label className={FIELD_CLASS}><span>Connect Site Content</span><NativeSelect value={config.enabled ? 'yes' : 'no'} onChange={(event) => setConfig({ enabled: event.target.value === 'yes' })}><option value="yes">Enabled — database collection</option><option value="no">Disabled — manually managed section</option></NativeSelect></label>}
      {config.enabled && <>
        {lockedCollectionComponent
          ? <div className={FIELD_CLASS}><span>Content type</span><p className="admin-small-note">This branded PPG section is connected to {COMPONENTS[lockedCollectionComponent].plural}. Its public renderer expects this content type, so it cannot be changed to an unrelated collection.</p></div>
          : <label className={FIELD_CLASS}><span>Content type</span><NativeSelect value={config.component} onChange={(event) => setConfig({ component: event.target.value as ContentComponent, selectedRecordIds: undefined })}>{selectableComponents.map((component) => <option key={component} value={component}>{COMPONENTS[component].plural}</option>)}</NativeSelect></label>}
        <label className={FIELD_CLASS}><span>Maximum records</span><Input type="number" min="1" max="100" value={String(singleRecordSection ? 1 : config.maxItems)} disabled={singleRecordSection} onChange={(event) => setConfig({ maxItems: Math.max(1, Math.min(100, Number(event.target.value) || 1)) })} />{singleRecordSection && <small className="admin-small-note">This section uses one record as its call-to-action content.</small>}</label>
        {!usesBrandedLandingLayout && <>
          <label className={FIELD_CLASS}><span>Arrangement</span><NativeSelect value={selectedLayout} onChange={(event) => setConfig({ layout: event.target.value as typeof config.layout })}>{layoutOptions.map((layout) => <option key={layout} value={layout}>{layout === 'grid' ? 'Grid' : layout === 'carousel' ? 'Carousel / scroller' : layout === 'masonry' ? 'Masonry gallery' : 'List'}</option>)}</NativeSelect></label>
          {(selectedLayout === 'grid' || selectedLayout === 'masonry') && <label className={FIELD_CLASS}><span>Desktop columns</span><NativeSelect value={String(config.columns)} onChange={(event) => setConfig({ columns: Number(event.target.value) as 2 | 3 | 4 })}><option value="2">2</option><option value="3">3</option><option value="4">4</option></NativeSelect></label>}
          {layoutOptions.length > 1 && <label className={FIELD_CLASS}><span>Mobile layout</span><NativeSelect value={selectedMobileLayout} onChange={(event) => setConfig({ mobileLayout: event.target.value as typeof selectedMobileLayout })}>{mobileLayoutOptions.map((layout) => <option key={layout} value={layout}>{layout === 'auto' ? 'Automatic (site default)' : layout === 'grid' ? 'Grid' : layout === 'carousel' ? 'Carousel / horizontal scroller' : 'List'}</option>)}</NativeSelect><small className="admin-small-note">Changes this section&apos;s arrangement only on screens 640px wide or smaller.</small></label>}
          {usesMobileGrid && <label className={FIELD_CLASS}><span>Mobile columns</span><NativeSelect value={String(config.mobileColumns ?? 1)} onChange={(event) => setConfig({ mobileColumns: Number(event.target.value) === 2 ? 2 : 1 })}><option value="1">1 column</option><option value="2">2 columns</option></NativeSelect></label>}
          <label className={FIELD_CLASS}><span>Gap (px)</span><Input type="number" min="0" max="64" value={String(config.gap)} onChange={(event) => setConfig({ gap: Math.max(0, Math.min(64, Number(event.target.value) || 0)) })} /></label>
          {selectedLayout === 'carousel' && <label className={FIELD_CLASS}><span>Cards visible in viewport</span><Input type="number" min="1" max="12" value={String(config.viewportItems)} onChange={(event) => setConfig({ viewportItems: Math.max(1, Math.min(12, Number(event.target.value) || 1)) })} /> </label>}
        </>}
      </>}
      {config.enabled && (config.component === 'notice' || config.component === 'job') && <p className="admin-small-note">Notice and job feeds use two columns on medium and larger screens, and one column on smaller screens.</p>}
      {config.enabled && section.type === 'contentFeed' && <fieldset className={`${ARRAY_FIELDSET_CLASS} mt-2 grid gap-2`}><legend>Public feed filters</legend><p className="admin-small-note">Choose which visitor controls appear above this content feed. Hiding a filter also disables that filter from affecting results.</p>{([['showSearch', 'Keyword search'], ['showCategoryFilter', 'Category / status filter'], ['showYearFilter', 'Year filter']] as const).map(([key, label]) => <label key={key} className="flex items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2 text-sm"><span>{label}</span><NativeSelect className="max-w-32" value={config[key] === false ? 'no' : 'yes'} onChange={(event) => setConfig({ [key]: event.target.value === 'yes' })}><option value="yes">Show</option><option value="no">Hide</option></NativeSelect></label>)}</fieldset>}
    </div>
    {config.enabled && <div className="cms-collection-manager grid gap-2.5 mt-3 p-3.5 border border-border rounded-md bg-muted [&_code]:text-xs">
      <div className="cms-collection-manager-head flex justify-between items-center gap-3 flex-wrap [&>div]:grid [&>div]:gap-0.75 [&_small]:text-muted-foreground [&_small]:text-xs max-[600px]:items-stretch max-[600px]:*:data-[slot=button]:w-full"><div><strong>Available {COMPONENTS[config.component].plural}</strong><small>{items.length} available · {selectedCount} included in this section{heading?.en ? ` · ${heading.en}` : ''}</small></div><Button size="sm" variant="default" className="cms-collection-add-button min-h-9 gap-1.5 border border-primary bg-primary px-3 font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setEditing('new')}><Plus size={14} /> Add content</Button></div>
      <label className={FIELD_CLASS}><span>Search available {COMPONENTS[config.component].plural.toLowerCase()}</span><Input type="search" value={collectionQuery} onChange={(event) => setCollectionQuery(event.target.value)} placeholder="Search title, slug or summary…" /></label>
      {loading ? <p className="admin-small-note">Loading site content…</p> : visibleItems.length ? <div className="cms-collection-items grid gap-2">{visibleItems.map((item) => <div key={item.id} className="cms-collection-item flex items-center gap-3 px-3 py-2 border border-border rounded-md bg-card max-[600px]:items-start">
        <label className="flex min-w-0 flex-1 items-center gap-2.5 text-sm">
          <Checkbox checked={selectedIds.has(item.id)} disabled={item.status !== 'published'} onChange={(event) => toggleRecord(item.id, event.target.checked)} aria-label={`${selectedIds.has(item.id) ? 'Hide' : 'Include'} ${item.values.title_en || item.slug} in this section`} />
          {item.values.image ? <Image className="cms-collection-thumb block w-14 shrink-0 h-10 object-cover rounded-md border border-border bg-muted" src={normalizeMediaSrc(item.values.image)} alt={item.values.title_en || item.slug} width={200} height={150} loading="lazy" unoptimized /> : <span className="cms-collection-thumb block w-14 shrink-0 h-10 rounded-md border border-border bg-muted cms-collection-thumb--empty place-items-center text-muted-foreground text-xs" aria-hidden="true">No image</span>}
          <span className="grid min-w-0 gap-0.5"><strong className="overflow-hidden text-ellipsis whitespace-nowrap">{item.values.title_en || item.slug}</strong><small className="text-muted-foreground text-xs">{item.slug} · {item.status}{item.values.routeParent ? ` · ${item.values.routeParent}` : ''}{item.status !== 'published' ? ' · publish to make available on the public feed' : ''}</small></span>
        </label>
        <Button size="sm" variant="outline" onClick={() => setEditing(item)}>Edit</Button>
      </div>)}</div> : <p className="admin-small-note">No matching {COMPONENTS[config.component].plural.toLowerCase()} found. Add one here or create it in Site Content.</p>}
      <a className={buttonClassName('ghost', 'sm')} href={`/admin/site-content?component=${config.component}&page=${encodeURIComponent(contentPage)}`}>Open all Site Content ↗</a>
      {editing !== null && <ContentEditor key={`${config.component}-${editing === 'new' ? 'new' : editing.id}`} component={config.component} record={editing === 'new' ? null : editing} defaultRouteParent={contentPage} presentation="modal" onSaved={(saved) => {
        // New published content created from this section's collection manager is
        // selected in this section immediately. Existing records keep their
        // explicit include/hide state when they are edited.
        if (editing === 'new' && saved.status === 'published') {
          setConfig({ selectedRecordIds: [...new Set([...selectedIds, saved.id])] })
        }
        setEditing(null)
        void refresh()
        toast.success('Section content saved.')
      }} onDeleted={() => { setEditing(null); void refresh() }} onClose={() => setEditing(null)} />}
    </div>}
  </fieldset>
}


type EditablePageDraft = PageData & { __cmsScaffold?: boolean }

function normalizeEditablePage(slug: string, data: PageData): EditablePageDraft {
  return {
    ...data,
    slug,
    status: slug === '/' ? 'published' : data.status,
    showContactMap: supportsLocationMap(slug) && data.showContactMap === true,
    showPageHero: data.showPageHero !== false,
    title: data.title ?? { en: slug === '/' ? 'Home' : slug, bn: slug === '/' ? 'Home' : slug },
    sections: Array.isArray(data.sections)
      ? (() => {
          const usedIds = new Set<string>()
          return data.sections.map((section, index) => {
            const originalId = typeof section.sectionId === 'string' ? section.sectionId.trim() : ''
            let sectionId = originalId || `section-${slug.replace(/[^a-z0-9]+/gi, '-')}-${index + 1}`
            if (usedIds.has(sectionId)) sectionId = `${sectionId}-repaired-${index + 1}`
            while (usedIds.has(sectionId)) sectionId = `${sectionId}-${index + 1}`
            usedIds.add(sectionId)
            return {
              ...section,
              sectionId,
              visible: section.homeComponent === 'locations' ? section.visible === true : section.visible !== false,
            }
          })
        })()
      : [],
  }
}

function clonePageValue<T>(value: T): T {
  return value === undefined ? value : JSON.parse(JSON.stringify(value)) as T
}

function samePageValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

function mergePageDraft<T>(base: T, local: T, remote: T, path = ''): { value: T; conflicts: string[] } {
  if (samePageValue(local, base)) return { value: clonePageValue(remote), conflicts: [] }
  if (samePageValue(remote, base) || samePageValue(local, remote)) return { value: clonePageValue(local), conflicts: [] }
  // When one editor deletes a field while another edits it, retain the edited
  // value and surface a conflict instead of silently deleting newer data.
  if (base !== undefined && local === undefined && remote !== undefined) {
    return { value: clonePageValue(remote), conflicts: [path || 'value'] }
  }
  if (base !== undefined && remote === undefined && local !== undefined) {
    return { value: clonePageValue(local), conflicts: [path || 'value'] }
  }
  if (Array.isArray(base) && Array.isArray(local) && Array.isArray(remote)) {
    const keyedSections = path === 'sections' || path.endsWith('.sections')
    const stableArrayKey = (entry: unknown): string | null => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null
      const record = entry as Record<string, unknown>
      const candidates = keyedSections ? ['sectionId', 'id', 'slug', 'key'] : ['id', 'slug', 'key', 'email']
      for (const field of candidates) {
        const value = record[field]
        if ((typeof value === 'string' && value.trim()) || (typeof value === 'number' && Number.isFinite(value))) return `${field}:${String(value)}`
      }
      return null
    }
    const allEntries = [...base, ...local, ...remote]
    const hasStableKeys = allEntries.length > 0 && allEntries.every((entry) => stableArrayKey(entry) !== null)
    if (hasStableKeys) {
      const baseMap = new Map(base.map((entry) => [stableArrayKey(entry)!, entry]))
      const localMap = new Map(local.map((entry) => [stableArrayKey(entry)!, entry]))
      const remoteMap = new Map(remote.map((entry) => [stableArrayKey(entry)!, entry]))
      const conflicts: string[] = []
      const mergedMap = new Map<string, unknown>()
      const keys = new Set([...baseMap.keys(), ...localMap.keys(), ...remoteMap.keys()])
      for (const key of keys) {
        const before = baseMap.get(key)
        const mine = localMap.get(key)
        const latest = remoteMap.get(key)
        if (before === undefined) {
          if (mine !== undefined && latest !== undefined && !samePageValue(mine, latest)) {
            const merged = mergePageDraft({}, mine, latest, `${path}[${key}]`)
            mergedMap.set(key, merged.value)
            conflicts.push(...merged.conflicts)
            if (!merged.conflicts.length) conflicts.push(`${path}[${key}]`)
          } else if (mine !== undefined || latest !== undefined) mergedMap.set(key, clonePageValue(mine ?? latest))
          continue
        }
        if (mine === undefined && latest === undefined) continue
        if (mine === undefined) {
          if (samePageValue(latest, before)) continue
          mergedMap.set(key, clonePageValue(latest))
          conflicts.push(`${path}[${key}] (deleted locally, edited remotely)`)
          continue
        }
        if (latest === undefined) {
          if (samePageValue(mine, before)) continue
          mergedMap.set(key, clonePageValue(mine))
          conflicts.push(`${path}[${key}] (edited locally, deleted remotely)`)
          continue
        }
        const merged = mergePageDraft(before, mine, latest, `${path}[${key}]`)
        mergedMap.set(key, merged.value)
        conflicts.push(...merged.conflicts)
      }
      // Preserve local order and append independently-added remote sections.
      const order = [...local.map(stableArrayKey), ...remote.map(stableArrayKey)].filter((key): key is string => Boolean(key))
      const seen = new Set<string>()
      const value = order.filter((key) => mergedMap.has(key) && !seen.has(key) && Boolean(seen.add(key))).map((key) => mergedMap.get(key)) as T
      return { value, conflicts }
    }
    if (base.length !== local.length || base.length !== remote.length) {
      // These arrays have no stable record key. Keep additions/edits from both
      // drafts until the editor explicitly resolves the reported conflict.
      const combined = [...local, ...remote]
      const unique = combined.filter((entry, index) => combined.findIndex((candidate) => samePageValue(candidate, entry)) === index)
      return { value: clonePageValue(unique) as T, conflicts: [path || 'sections'] }
    }
    const conflicts: string[] = []
    const value = local.map((entry, index) => {
      const merged = mergePageDraft(base[index], entry, remote[index], `${path}[${index}]`)
      conflicts.push(...merged.conflicts)
      return merged.value
    }) as T
    return { value, conflicts }
  }
  const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
  if (isObject(base) && isObject(local) && isObject(remote)) {
    const value: Record<string, unknown> = {}
    const conflicts: string[] = []
    for (const key of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
      const merged = mergePageDraft(base[key], local[key], remote[key], path ? `${path}.${key}` : key)
      if (merged.value !== undefined) value[key] = merged.value
      conflicts.push(...merged.conflicts)
    }
    return { value: value as T, conflicts }
  }
  return { value: clonePageValue(local), conflicts: [path || 'value'] }
}

export default function PageBuilderPage() {
  const searchParams = useSearchParams()
  const requestedSlug = searchParams.get('slug')
  const { dirty: anyEditorDirty } = useAdminActions()
  const [pages, setPages] = useState<PageIndexItem[]>([])
  const [slug, setSlug] = useState('')
  const [draft, setDraft] = useState<EditablePageDraft | null>(null)
  const [updatedAt, setUpdatedAt] = useState<string | undefined>()
  const [loading, setLoading] = useState(true)
  const [pageLoading, setPageLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [visibilitySaving, setVisibilitySaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [error, setError] = useState('')
  const [newSectionType, setNewSectionType] = useState<Section['type']>('richText')
  const [newLandingComponent, setNewLandingComponent] = useState<LandingComponentKey>('growth')
  const [pageQuery, setPageQuery] = useState('')
  const [activeSectionIndex, setActiveSectionIndex] = useState(0)
  const [activePageTab, setActivePageTab] = useState<PageEditorTab>('seo')
  const [baseline, setBaseline] = useState('')

  const loadIndex = useCallback(() => {
    setLoading(true); setError('')
    return getPageBuilderIndex()
      .then((data) => {
        const available = data.availablePages ?? []
        setPages(available)
        setSlug((current) => available.some((page) => page.slug === current) ? current : (available.some((page) => page.slug === '/') ? '/' : available[0]?.slug || ''))
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load pages.'))
      .finally(() => setLoading(false))
  }, [])

  const loadPage = useCallback((nextSlug: string) => {
    if (!nextSlug) return Promise.resolve()
    setSaveError(''); setPageLoading(true); setError('')
    return getEditablePage(nextSlug)
      .then((result) => {
        const data = result.override ?? result.fallback
        if (!data) throw new Error('No content is available for this page.')
        const normalizedDraft = normalizeEditablePage(nextSlug, data)
        setBaseline(JSON.stringify(normalizedDraft))
        setActiveSectionIndex(0)
        setDraft(normalizedDraft)
        setUpdatedAt(result.meta?.updatedAt)
      })
      .catch((cause: unknown) => { setBaseline(''); setDraft(null); setError(cause instanceof Error ? cause.message : 'Unable to load page.') })
      .finally(() => setPageLoading(false))
  }, [])

  // The query parameter is part of the route state, so sidebar links can
  // switch directly between a selected internal page and the homepage editor
  // even when the Page Builder component remains mounted.
  useEffect(() => {
    const cleanRequestedSlug = requestedSlug?.trim()
    if (cleanRequestedSlug) {
      const nextSlug = cleanRequestedSlug === '/' || cleanRequestedSlug.startsWith('/')
        ? cleanRequestedSlug
        : `/${cleanRequestedSlug}`
      void Promise.resolve().then(() => setSlug(nextSlug))
    }
  }, [requestedSlug])

  // Load and repair the MySQL page index on entry to Page Builder.
  useEffect(() => {
    void Promise.resolve().then(() => loadIndex())
  }, [loadIndex])

  // Load the selected page whenever the selected route changes.
  useEffect(() => {
    if (!slug) return
    void Promise.resolve().then(() => loadPage(slug))
  }, [slug, loadPage])

  const pagesSorted = useMemo(() => [...pages].sort((a, b) => {
    if (a.slug === '/') return -1
    if (b.slug === '/') return 1
    if (a.navigationSortPath && b.navigationSortPath) return a.navigationSortPath.localeCompare(b.navigationSortPath) || a.slug.localeCompare(b.slug)
    if (a.navigationSortPath) return -1
    if (b.navigationSortPath) return 1
    return a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug)
  }).filter((p) => !pageQuery.trim() || `${p.slug} ${p.title.en} ${p.title.bn} ${p.navigationPath || ''}`.toLowerCase().includes(pageQuery.trim().toLowerCase())), [pages, pageQuery])
  const updateTop = <K extends keyof PageData>(key: K, value: PageData[K]) => {
    setSaveError('')
    // Page-level metadata/configuration edits do not replace a live PPG template.
    // A scaffold becomes a Page Builder page only after the administrator changes
    // its actual section composition/content via updateSection or the section tools.
    setDraft((cur) => cur ? ({ ...cur, [key]: value }) : cur)
  }
  const updateSection = (index: number, value: PageSection) => {
    setSaveError('')
    setDraft((cur) => cur ? ({ ...cur, __cmsScaffold: false, sections: cur.sections.map((s, i) => i === index ? value : s) }) : cur)
  }
  const duplicateSection = (index: number) => {
    setSaveError('')
    const selected = draft?.sections[index]
    if (selected?.homeComponent) {
      toast.error('This branded layout is unique on a page. Add a standard Page Builder section for additional content.')
      return
    }
    setDraft((cur) => {
      if (!cur || index < 0 || index >= cur.sections.length) return cur
      const duplicate = JSON.parse(JSON.stringify(cur.sections[index])) as PageSection
      duplicate.sectionId = `section-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      const nextSections = [...cur.sections]
      nextSections.splice(index + 1, 0, duplicate)
      return { ...cur, __cmsScaffold: false, sections: nextSections }
    })
    setActiveSectionIndex(index + 1)
    setActivePageTab('sections')
    toast.success('Section duplicated. Use Save all in the workspace header to publish the copy.')
  }

  function save() {
    if (!draft || !slug) return Promise.resolve()
    if (!draft.title.en.trim()) { const issue = 'Enter the page title in English.'; setSaveError(issue); toast.error(issue); return Promise.resolve() }
    const compositionIssue = validatePageComponentLayers(slug, draft.sections)
    if (compositionIssue) { setSaveError(compositionIssue); setActivePageTab('sections'); toast.error(compositionIssue); return Promise.resolve() }
    for (const section of draft.sections) {
      const b = section.buttonConfig
      if (b?.visible) {
        const validateButton = (routeValue: string | undefined, action: SectionButtonConfig['action'] | SectionButtonConfig['secondaryAction'], label: string) => {
          const route = routeValue?.trim()
          if (!route) return `${label} needs a destination route or URL.`
          if (action === 'external' && !/^https?:\/\//i.test(route)) return `${label} external URLs must begin with http:// or https://.`
          if (action === 'anchor' && !route.startsWith('#') && !route.includes('#')) return `${label} anchor actions need a #anchor or a route with #anchor.`
          if (action !== 'external' && /^https?:\/\//i.test(route)) return `${label} uses an external URL; choose External URL as the action.`
          return ''
        }
        if (b.mode === 'primary' || b.mode === 'both') { const issue = validateButton(b.href, b.action, 'Primary button'); if (issue) { setSaveError(issue); toast.error(issue); return Promise.resolve() } }
        if (b.mode === 'secondary' || b.mode === 'both') { const issue = validateButton(b.secondaryHref ?? (b.mode === 'secondary' ? b.href : undefined), b.secondaryAction, 'Secondary button'); if (issue) { setSaveError(issue); toast.error(issue); return Promise.resolve() } }
      }
    }
    setSaveError('')
    setSaving(true)
    const savedSnapshot = { ...draft, slug, ...(slug === '/' ? { status: 'published' as const } : {}) }
    return saveEditablePage(slug, savedSnapshot, updatedAt)
      .then(() => {
        setBaseline(JSON.stringify(savedSnapshot))
        toast.success('Page layout and content saved to the database.')
        return loadPage(slug)
      })
      .then(() => loadIndex())
      .catch(async (cause: unknown) => {
        const error = cause as Error & { status?: number }
        const message = error.message || 'Unable to save page.'
        if (error.status === 409 && baseline) {
          try {
            const latestResult = await getEditablePage(slug)
            const latestData = latestResult.override ?? latestResult.fallback
            if (!latestData || !latestResult.meta?.updatedAt) throw new Error('The latest page version is unavailable.')
            const latestDraft = normalizeEditablePage(slug, latestData)
            const baseDraft = JSON.parse(baseline) as EditablePageDraft
            const merged = mergePageDraft(baseDraft, savedSnapshot, latestDraft)
            setDraft(merged.value)
            setBaseline(JSON.stringify(latestDraft))
            setUpdatedAt(latestResult.meta.updatedAt)
            const conflicts = merged.conflicts.length
              ? ` Both sessions edited: ${merged.conflicts.slice(0, 8).join(', ')}${merged.conflicts.length > 8 ? ', …' : ''}. Your values were retained for those fields; review them before saving again.`
              : ' Non-overlapping changes from the latest saved version have been merged into your draft. Review and save again.'
            setSaveError(`This page changed in another session.${conflicts}`)
            toast.error('Concurrent changes detected', { description: 'Your draft is preserved and merged with the latest page. Review and save again.' })
          } catch (reloadError) {
            setSaveError(`${message} The latest page could not be loaded, so your draft remains unchanged. Retry after restoring the database connection.`)
            toast.error(message)
          }
        } else {
          setSaveError(message)
          toast.error(message, { description: 'Your edits are still in this form. Correct the issue and try saving again.' })
        }
      })
      .finally(() => setSaving(false))
  }

  const activePageIndex = pages.find((page) => page.slug === slug)

  async function changeNavigationVisibility(visible: boolean) {
    if (!slug || slug === '/' || !activePageIndex?.navigationId || visibilitySaving) return
    setVisibilitySaving(true)
    try {
      const result = await setEditablePageNavigationVisibility(slug, visible)
      setPages((current) => current.map((page) => page.slug === slug ? { ...page, navigationVisible: result.visible } : page))
      toast.success(result.visible ? 'Page is now listed in public navigation.' : 'Page is hidden from public navigation; published links to its URL can still open it.')
      await loadIndex()
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to change page visibility.')
    } finally {
      setVisibilitySaving(false)
    }
  }

  async function removeCurrentPage() {
    if (!slug || slug === '/' || deleting) return
    const page = activePageIndex
    const confirmMessage = page?.navigationId
      ? `Delete “${draft?.title.en || slug}” and its navigation branch? Any nested pages under this menu will also be removed. This cannot be undone.`
      : `Delete the saved page document “${slug}”? This cannot be undone.`
    if (anyEditorDirty && !window.confirm('There are unsaved edits. Discard them and continue with deletion?')) return
    if (!window.confirm(confirmMessage)) return
    setDeleting(true)
    try {
      await deleteEditablePage(slug)
      toast.success('Page and associated navigation records deleted.')
      setDraft(null)
      setBaseline('')
      setUpdatedAt(undefined)
      setActiveSectionIndex(0)
      setActivePageTab('seo')
      setSlug('')
      await loadIndex()
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to delete this page.')
    } finally {
      setDeleting(false)
    }
  }

  const pageDirty = Boolean(draft && baseline !== JSON.stringify(draft))
  useRegisterAdminActions('page-builder-current-page', {
    save,
    reload: () => slug ? loadPage(slug) : loadIndex(),
    dirty: pageDirty,
    saving,
    label: 'Page layout',
  })

  function changePage(nextSlug: string) {
    if (nextSlug === slug) return
    if (anyEditorDirty && !window.confirm('You have unsaved changes in this page or one of its editors. Discard them and open another page?')) return
    setBaseline('')
    setActiveSectionIndex(0)
    setActivePageTab('seo')
    setDraft(null)
    setSlug(nextSlug)
  }

  const sections = draft?.sections ?? []
  const duplicateCompositionByIndex = new Map<number, string>()
  const firstRenderIdentityIndex = new Map<string, number>()
  sections.forEach((section, index) => {
    if (section.visible === false) return
    const identity = pageSectionRenderIdentity(section, slug)
    if (!identity) return
    const first = firstRenderIdentityIndex.get(identity)
    if (first !== undefined) {
      const label = identity === 'service-directory' ? 'service catalogue slot'
        : identity.startsWith('landing:') ? identity.slice('landing:'.length)
          : identity.startsWith('feed:') ? 'same content feed' : 'same authored content'
      duplicateCompositionByIndex.set(index, label)
      duplicateCompositionByIndex.set(first, label)
    } else firstRenderIdentityIndex.set(identity, index)
  })
  const markedProjectsSectionIndex = slug === '/community' ? sections.findIndex(isProjectsCollectionMarker) : -1
  const projectsCatalogSectionIndex = slug === '/community'
    ? markedProjectsSectionIndex >= 0 ? markedProjectsSectionIndex : sections.findIndex(isProjectsCollectionPresentation)
    : -1
  function addPageSection() {
    if (!draft) return
    const next = blankSection(newSectionType, { en: `New ${newSectionType} section`, bn: `New ${newSectionType} section` })
    setActiveSectionIndex(draft.sections.length)
    setActivePageTab('sections')
    setDraft((current) => current ? ({ ...current, __cmsScaffold: false, sections: [...current.sections, next] }) : current)
  }
  function addLandingSection(key: LandingComponentKey) {
    if (!draft) return
    const option = LANDING_COMPONENT_OPTIONS.find((item) => item.key === key)
    if (!option) return
    const selectedIdentity = landingComponentIdentity(key)
    if (draft.sections.some((section) => landingComponentIdentity(section.homeComponent) === selectedIdentity && Boolean(section.homeComponent))) {
      toast.error('This landing composition or an equivalent layout already exists on the page.')
      return
    }
    const next = blankSection(option.type, { en: option.label, bn: option.labelBn })
    const landingCollectionByKey: Partial<Record<LandingComponentKey, ContentComponent>> = {
      growth: 'stat', news: 'news', successStories: 'success-story', services: 'service',
      operations: 'operation', community: 'project', why: 'reason', sectors: 'service', impactCards: 'service', developmentAreas: 'service',
    }
    const landingCollectionComponent = landingCollectionByKey[key] ?? defaultCollectionComponent(option.type, key)
    const isCollectionLanding = Object.prototype.hasOwnProperty.call(landingCollectionByKey, key)
    next.dataSource = key === 'missionVisionValues' ? 'portfolio-mvv' : undefined
    next.contentCollection = {
      enabled: isCollectionLanding,
      component: landingCollectionComponent,
      maxItems: key === 'news' || key === 'successStories' ? 8 : 6,
      layout: 'grid', columns: 3, gap: 24, viewportItems: 3,
      showSearch: false, showCategoryFilter: false, showYearFilter: false,
    }
    next.homeComponent = key
    if (['hero', 'growth', 'visaFeature', 'visaAction', 'news', 'successStories', 'workTogether'].includes(key)) {
      const labels: Partial<Record<LandingComponentKey, string>> = { hero: 'Discuss your requirements', growth: 'About us', visaFeature: 'Explore visa support', visaAction: 'Explore visa support', news: 'View all news', successStories: 'View all case studies', workTogether: 'Talk to our team' }
      const destinations: Partial<Record<LandingComponentKey, string>> = { hero: '#contact', growth: '/about', visaFeature: '/services/visa-processing', visaAction: '/services/visa-processing', news: '/news', successStories: '/community/case-studies', workTogether: '#contact' }
      next.buttonConfig = { ...defaultButton(true), label: { en: labels[key] || 'Learn more', bn: labels[key] || 'Learn more' }, href: destinations[key] || '/contact' }
    }
    // Landing compositions are structural presets; their visible content fields are editable below.
    setActiveSectionIndex(draft.sections.length)
    setActivePageTab('sections')
    setDraft((current) => current ? ({ ...current, __cmsScaffold: false, sections: [...current.sections, next] }) : current)
  }
  return <div className="admin-page-stack scrollbar-none">
    <AdminWorkspaceGrid
      layout="split"
      columns="minmax(180px, 0.28fr) minmax(0, 0.72fr)"
      className="pb-workspace"
      ariaLabel="Page selector and page editor"
    >
    <AdminDataContainer
      label="Page selection"
      className="pb-page-selector"
      headerContent={
        <div className="grid gap-2">
          <SectionToolbar
            title="Pages"
            search={pageQuery}
            onSearch={setPageQuery}
            searchPlaceholder="Filter pages…"
          />
          <p className="admin-small-note">Select a page to edit its sections. Add internal pages from Site Navigation.</p>
          <div className="flex flex-wrap gap-3 text-xs">
            <a className="font-semibold text-primary underline underline-offset-4" href="/admin/navigation">Manage Site Navigation ↗</a>
            <a className="font-semibold text-primary underline underline-offset-4" href="/admin/site-content">Manage Site Content ↗</a>
          </div>
        </div>
      }
      footer={
        <div className="pb-container-footer grid" role="status">
          <span>Showing {pagesSorted.length} of {pages.length} pages</span>
          <span>Select a page to edit its settings and sections.</span>
        </div>
      }
    >
        <div className="flex flex-col p-2 gap-2 overflow-wrap">
          {pagesSorted.map((page) => 
          <Button 
            id={`pb-page-tab-${page.slug === '/' ? 'home' : page.slug.replace(/[^a-z0-9_-]+/gi, '-')}`}
            variant={page.slug === slug ? "default" : "outline"} 
            aria-controls="pb-page-editor-panel" 
            aria-selected={slug === page.slug} 
            data-page-option={`${page.slug} ${page.title.en} ${page.title.bn}`.toLowerCase()} 
            type="button" key={page.slug} 
            className="flex h-auto min-h-0 w-full max-w-full flex-col items-start justify-start whitespace-normal break-words p-3 text-left leading-snug"
            style={{ marginInlineStart: page.navigationLevel ? `${Math.min(Math.max(page.navigationLevel - 1, 0), 5) * 8}px` : undefined }}
            onClick={() => changePage(page.slug)}
          >
            <strong><span>{page.slug === '/' ? 'Home page' : page.navigationLabel || page.title.en || page.slug}</span></strong>
            <small><code>{page.slug}</code></small>
            {page.navigationPath && <small className="max-w-full break-words text-left text-muted-foreground">{page.navigationPath} · Level {page.navigationLevel}</small>}
          </Button>)}
          {!pagesSorted.length && <span className="admin-small-note">{pages.length ? 'No pages match this search.' : 'The homepage is created automatically. Create an internal Page item in Site Navigation to add another editable page.'}</span>}
        </div>
    </AdminDataContainer>



    <AdminDataContainer
      label="Selected page editor"
      bodyScroll="auto"
      headerContent={
        <div className="flex w-full">
          <div className="flex w-full flex-col">
            <strong className="text-sm">{slug === '/' ? 'Homepage' : activePageIndex?.title.en }</strong>
            <span className="text-xs text-muted-foreground wrap-break-word">Editing route <code>{slug}</code></span>
          </div>
          <SectionToolbar
            title="Page editor"
            actions={
              <div className="flex gap-2">
                {draft && slug !== '/' && activePageIndex?.navigationId && <Button size="sm" variant="outline" onClick={() => void changeNavigationVisibility(activePageIndex.navigationVisible === false)} disabled={visibilitySaving || deleting || pageLoading} title="Controls the public navigation listing; publication status controls direct route access.">{activePageIndex.navigationVisible === false ? <Eye size={14} /> : <EyeOff size={14} />}Hide</Button>}
                {draft && slug !== '/' && <Button size="sm" variant="destructive" onClick={() => void removeCurrentPage()} disabled={deleting || saving || pageLoading} title="Delete this page and its navigation branch"><Trash2 size={14} />Delete</Button>}
                <Button size="sm" onClick={() => void save()} disabled={!draft || !pageDirty || saving || pageLoading} title="Save all page builder changes"><Save size={14} />Save</Button>
                {draft && <a className="flex items-center gap-2 p-2 rounded-lg border border-border" href={slug === '/' ? '/' : slug} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />Open</a>}
              </div>
            }
          />
        </div>
      }
      footer={
        <div className="pb-container-footer flex items-center justify-between gap-2 flex-wrap text-xs text-muted-foreground" role="status" aria-live="polite">
          <span className={`pb-save-state font-semibold ${saving ? 'is-saving' : pageDirty ? 'is-dirty' : 'is-saved'}`}>{saving ? 'Saving changes…' : pageDirty ? 'Unsaved changes' : draft ? 'All changes saved' : 'No page selected'}</span>
          <span>{slug ? `Route: ${slug}` : 'Choose a page from the list.'}</span>
        </div>
      }
    >
    {loading && !pages.length ? <PageLoading rows={4} /> : error && !draft ? <AdminErrorState message={error} onRetry={() => { void loadIndex(); if (slug) void loadPage(slug) }} /> : <div className="pb-layout grid grid-cols-1 gap-3.5 items-start">
      <section id="pb-page-editor-panel" className="pb-editor min-w-0 flex flex-col gap-3" role="tabpanel" tabIndex={0} aria-label={`Editing ${slug === '/' ? 'Home page' : slug || 'page'}`}>
        {pageLoading || !draft ? <PageLoading rows={4} /> : <>
          {draft.__cmsScaffold === true && <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm" role="note"><strong className="block">{slug === '/' ? 'Editable homepage starter composition' : 'Editable page starter composition'}</strong><span className="text-muted-foreground">These sections are the live page composition and can be edited, reordered, hidden or removed here. Saving a section change converts this starter document into your authored page.</span></div>}
          <nav
            className="pb-page-editor-tabs sticky top-0 z-40 flex items-center gap-1.5 min-w-0 overflow-x-auto p-2 border border-border rounded-md bg-card shadow-md scrollbar-thin overscroll-x-contain"
            role="tablist"
            aria-label="Selected page editor"
          >
            {([
              { value: 'seo', label: 'SEO' },
              { value: 'typography', label: 'Typography' },
              { value: 'configuration', label: 'Page configuration' },
              { value: 'sections', label: 'Sections' },
            ] as const).map((tab) => (
              <Button
                key={tab.value}
                id={`pb-primary-tab-${tab.value}`}
                type="button"
                role="tab"
                aria-selected={activePageTab === tab.value}
                aria-controls={`pb-primary-panel-${tab.value}`}
                tabIndex={activePageTab === tab.value ? 0 : -1}
                size="sm"
                variant={activePageTab === tab.value ? 'default' : 'outline'}
                className="pb-page-editor-tab shrink-0 min-w-26 justify-center"
                onClick={() => setActivePageTab(tab.value)}
              >
                {tab.label}
              </Button>
            ))}
          </nav>

          <section
            id="pb-primary-panel-seo"
            role="tabpanel"
            aria-labelledby="pb-primary-tab-seo"
            tabIndex={0}
            hidden={activePageTab !== 'seo'}
            className="pb-page-editor-panel min-w-0"
          >
            <Card>
              <CardHeader>
                <CardTitle>SEO and social metadata</CardTitle>
                <CardDescription>Manage the page title, search snippets, social preview, and crawler directives for this route.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className={FORM_GRID_CLASS}>
                  <div className="cms-span-2 col-span-2 max-[700px]:col-auto"><BilingualInputs label="Page title" value={draft.title} onChange={(title) => updateTop('title', title)} /></div>
                  <div className="cms-span-2 col-span-2 max-[700px]:col-auto"><BilingualInputs label="Page subtitle / metadata summary" value={draft.subtitle ?? blankBi()} onChange={(subtitle) => updateTop('subtitle', subtitle)} multiline /></div>
                  <div className="cms-span-2 col-span-2 max-[700px]:col-auto"><MediaField label={slug === '/' ? 'Social preview image (Open Graph)' : 'Hero / social preview image'} value={draft.heroImage ?? ''} onChange={(value) => updateTop('heroImage', value || undefined)} alt={draft.title.en} helper={slug === '/' ? 'Sets the homepage link-preview image. Edit the visible homepage carousel images in the Landing Page Hero section below.' : 'Upload an approved image or paste an existing HTTPS / CMS media URL.'} /></div>
                  <div className="cms-span-2 col-span-2 max-[700px]:col-auto"><BilingualInputs label="Search description" value={draft.metaDescription ?? blankBi()} onChange={(metaDescription) => updateTop('metaDescription', metaDescription)} multiline /></div>
                  <label className={PAGE_FIELD_CLASS}>
                    <span>Search engine indexing</span>
                    <NativeSelect value={draft.noIndex ? 'noindex' : 'index'} onChange={(e) => updateTop('noIndex', e.target.value === 'noindex')}>
                      <option value="index">Allow indexing</option>
                      <option value="noindex">Hide from search engines</option>
                    </NativeSelect>
                    <small className="admin-small-note">Controls the page-level robots index directive. Draft and archived pages are not publicly rendered.</small>
                  </label>
                  <label className={PAGE_FIELD_CLASS}>
                    <span>Search crawler links</span>
                    <NativeSelect value={draft.noFollow ? 'nofollow' : 'follow'} onChange={(e) => updateTop('noFollow', e.target.value === 'nofollow')}>
                      <option value="follow">Allow link following</option>
                      <option value="nofollow">Do not follow links</option>
                    </NativeSelect>
                  </label>
                </div>
              </CardContent>
            </Card>
          </section>

          <section
            id="pb-primary-panel-typography"
            role="tabpanel"
            aria-labelledby="pb-primary-tab-typography"
            tabIndex={0}
            hidden={activePageTab !== 'typography'}
            className="pb-page-editor-panel min-w-0"
          >
            <Card>
              <CardHeader>
                <CardTitle>Typography</CardTitle>
                <CardDescription>Customize the typography used by this page without changing the global site theme.</CardDescription>
              </CardHeader>
              <CardContent>
                <CmsTypographyEditor value={draft.typography} onChange={(typography) => updateTop('typography', typography)} title="Page typography" />
              </CardContent>
            </Card>
          </section>

          <section
            id="pb-primary-panel-configuration"
            role="tabpanel"
            aria-labelledby="pb-primary-tab-configuration"
            tabIndex={0}
            hidden={activePageTab !== 'configuration'}
            className="pb-page-editor-panel min-w-0"
          >
            <Card>
              <CardHeader>
                <CardTitle>Page configuration</CardTitle>
                <CardDescription>Control the page layout, reusable template, publication state, and other page-level display settings.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className={FORM_GRID_CLASS}>
                  {slug !== '/' && <label className={PAGE_FIELD_CLASS}>
                    <span>Page layout</span>
                    <NativeSelect value={draft.layout ?? 'standard'} onChange={(e) => updateTop('layout', e.target.value as PageData['layout'])}>
                      <option value="standard">Standard width</option><option value="wide">Wide content</option><option value="narrow">Narrow reading</option><option value="editorial">Editorial panels</option>
                    </NativeSelect>
                  </label>}
                  {slug !== '/' && <label className={PAGE_FIELD_CLASS}>
                    <span>Page presentation profile</span>
                    <NativeSelect value={draft.pageView ?? 'default'} onChange={(e) => updateTop('pageView', e.target.value as NonNullable<PageData['pageView']>)}>
                      <option value="default">Standard sections</option><option value="staff-directory">Staff directory</option><option value="resource-library">Resource library</option><option value="location-directory">Office &amp; location directory</option>
                    </NativeSelect>
                    <small className="admin-small-note">Sets a page presentation profile only. All visible page content remains in the editable sections below.</small>
                  </label>}
                  {slug !== '/' && <label className={PAGE_FIELD_CLASS}>
                    <span>Content card style</span>
                    <NativeSelect value={draft.cardStyle ?? 'default'} onChange={(e) => updateTop('cardStyle', e.target.value as NonNullable<PageData['cardStyle']>)}>
                      <option value="default">Theme default</option><option value="social">Social development cards</option><option value="enterprise">Enterprise catalogue cards</option>
                    </NativeSelect>
                  </label>}
                  <div className="grid min-w-0 gap-3 rounded-lg border border-border bg-muted/20 p-3 sm:col-span-2">
                    <div className="grid gap-1"><strong className="text-sm">Page elements</strong><p className="admin-small-note">Manage every section on this page. Hide keeps content for later; Delete removes it from the page.</p></div>
                    {slug !== '/' && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3"><div className="grid gap-0.5"><strong className="text-sm">Page title banner</strong><small className="admin-small-note">Show the page title and subtitle above the editable sections.</small></div><Button type="button" size="sm" variant="outline" onClick={() => updateTop('showPageHero', draft.showPageHero === false)}>{draft.showPageHero === false ? <EyeOff size={13} /> : <Eye size={13} />}{draft.showPageHero === false ? 'Hide banner' : 'Show banner'}</Button></div>}
                    <div className="grid min-w-0 gap-2">
                      {sections.map((section, index) => {
                        const heading = getBilingual((section as JsonObject).heading)
                        const label = heading?.en || heading?.bn || section.homeComponent || `${section.type} ${index + 1}`
                        return <div key={section.sectionId || `${section.type}-${index}`} className="flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-border bg-card p-2">
                          <Button type="button" variant="ghost" className="h-auto min-w-0 flex-1 justify-start truncate px-2 py-1 text-left text-sm font-medium hover:text-primary" onClick={() => { setActiveSectionIndex(index); setActivePageTab('sections') }}>{label}<span className="ml-2 text-xs text-muted-foreground">{section.type}</span>{duplicateCompositionByIndex.has(index) && <span className="ml-2 rounded border border-amber-500/40 px-1.5 py-0.5 text-xs text-amber-700 dark:text-amber-300">duplicate</span>}</Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => updateSection(index, { ...section, visible: section.visible === false })} aria-label={`${section.visible === false ? 'Show' : 'Hide'} ${label}`}><Eye size={13} />{section.visible === false ? 'Show' : 'Hide'}</Button>
                          <Button type="button" size="icon" variant="ghost" className="text-destructive" onClick={() => { if (!window.confirm(`Delete ${label} from this page?`)) return; setDraft((current) => current ? { ...current, __cmsScaffold: false, sections: current.sections.filter((_, i) => i !== index) } : current); setActiveSectionIndex((current) => Math.max(0, Math.min(current > index ? current - 1 : current, sections.length - 2))) }} aria-label={`Delete ${label}`}><Trash2 size={14} /></Button>
                        </div>
                      })}
                      {!sections.length && <p className="admin-small-note">This page has no sections yet. Open the Sections tab to add its first section.</p>}
                    </div>
                    {slug !== '/' && supportsLocationMap(slug) && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3"><div className="grid gap-0.5"><strong className="text-sm">Location map</strong><small className="admin-small-note">Available only on the Contact page. Hidden by default.</small></div><Button type="button" size="sm" variant="outline" onClick={() => updateTop('showContactMap', draft.showContactMap !== true)}>{draft.showContactMap ? <EyeOff size={13} /> : <Eye size={13} />}{draft.showContactMap ? 'Hide map' : 'Show map'}</Button></div>}
                  </div>
                  {slug !== '/' && <label className={PAGE_FIELD_CLASS}>
                    <span>Routed page content padding</span>
                    <NativeSelect value={draft.contentPadding ?? 'normal'} onChange={(e) => updateTop('contentPadding', e.target.value as NonNullable<PageData['contentPadding']>)}>
                      <option value="none">No outer vertical padding</option><option value="compact">Compact</option><option value="normal">Default</option><option value="spacious">Spacious</option>
                    </NativeSelect>
                    <small className="admin-small-note">Controls the vertical spacing between the hero and routed page sections, as well as spacing between sections.</small>
                  </label>}
                  <label className={PAGE_FIELD_CLASS}>
                    <span>Publication status</span>
                    <NativeSelect value={slug === '/' ? 'published' : (draft.status ?? 'published')} disabled={slug === '/'} onChange={(e) => updateTop('status', e.target.value as PageData['status'])}>
                      <option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option>
                    </NativeSelect>
                    {slug === '/' && <small className="admin-small-note">The landing page route stays published; hide individual sections when needed.</small>}
                  </label>
                  <label className={PAGE_FIELD_CLASS}>
                    <span>Page sort order</span>
                    <Input type="number" value={String(draft.sortOrder ?? 0)} onChange={(e) => updateTop('sortOrder', Math.max(0, Number(e.target.value) || 0))} />
                  </label>
                </div>
              </CardContent>
            </Card>
          </section>

          <section
            id="pb-primary-panel-sections"
            role="tabpanel"
            aria-labelledby="pb-primary-tab-sections"
            tabIndex={0}
            hidden={activePageTab !== 'sections'}
            className="pb-page-editor-panel grid gap-3.5 min-w-0"
          >
            <div className="pb-sections-toolbar grid gap-2.5 min-w-0">
              <div>
                <SectionToolbar
                  tabs={sections.length > 0 ? (
                    <AdminSectionTabs
                      label="Page section editors"
                      value={String(Math.min(activeSectionIndex, sections.length - 1))}
                      onChange={(next) => setActiveSectionIndex(Number(next))}
                      items={sections.map((section, index) => ({
                        value: String(index),
                        label: `${getBilingual((section as JsonObject).heading)?.en || section.homeComponent || `${section.type} ${index + 1}`}${duplicateCompositionByIndex.has(index) ? ' · DUPLICATE' : ''}`,
                        count: undefined,
                      }))}
                    />
                  ) : undefined}
                  actions={
                    <div className="grid w-full grid-cols-2 gap-3 xl:grid-cols-4">
                      <Select height="36px" optionDisplay="dropdown" aria-label="Page section type" value={newSectionType} onChange={(e) => setNewSectionType(e.target.value as Section['type'])}>
                        {SECTION_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                      </Select>
                      <Button variant="outline" onClick={addPageSection}>
                        <Plus size={14} /> Add section
                      </Button>
                      <Select height="36px" optionDisplay="dropdown" aria-label={slug === '/' ? 'Landing composition' : 'Reusable landing composition'} value={newLandingComponent} onChange={(e) => setNewLandingComponent(e.target.value as LandingComponentKey)}>
                        {LANDING_COMPONENT_OPTIONS.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
                      </Select>
                      <Button variant="outline" onClick={() => addLandingSection(newLandingComponent)}>
                        <Plus size={14} /> {slug === '/' ? 'Add landing composition' : 'Add landing UI'}
                      </Button>
                    </div>
                  }
                />
              </div>
            </div>
            {duplicateCompositionByIndex.size > 0 && <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm text-foreground" role="alert"><strong className="block">Duplicate page sections detected</strong><p className="mt-1 text-sm">The public page suppresses repeated branded layouts, identical authored sections and duplicate published feeds to prevent repeated content. Keep one copy or edit the second section’s content/source. Saving is blocked until the CMS section list matches the public page.</p><p className="mt-1 text-xs text-muted-foreground">Affected section numbers: {[...duplicateCompositionByIndex.keys()].sort((a, b) => a - b).map((index) => index + 1).join(', ')}</p></div>}
            <div className="pb-sections-list flex flex-col gap-3 min-w-0 [&>div[data-section-index]]:scroll-mt-28">
              {sections.length > 0 ? sections.map((section, index) => (
              <div
                id={`pb-section-${index}`}
                data-section-index={index}
                key={section.sectionId || `${slug}-section-${index}`}
                hidden={index !== Math.min(activeSectionIndex, sections.length - 1)}
                role={index === Math.min(activeSectionIndex, sections.length - 1) ? 'tabpanel' : undefined}
                aria-label={index === Math.min(activeSectionIndex, sections.length - 1) ? `Editing section ${index + 1}` : undefined}
              >
                <SectionCard
                  section={section}
                  index={index}
                  total={sections.length}
                  pageSlug={slug}
                  isProjectsCatalogSection={index === projectsCatalogSectionIndex}
                  duplicateComposition={duplicateCompositionByIndex.get(index)}
                  onChange={(value) => updateSection(index, value)}
                  onMove={(delta) => {
                    const nextIndex = Math.max(0, Math.min(index + delta, sections.length - 1))
                    setDraft((cur) => cur ? ({ ...cur, __cmsScaffold: false, sections: moveItem(cur.sections, index, nextIndex) }) : cur)
                    setActiveSectionIndex(nextIndex)
                  }}
                  onDuplicate={() => duplicateSection(index)}
                  onRemove={() => {
                    if (!confirm(`Remove section ${index + 1}?`)) return
                    setDraft((cur) => cur ? ({ ...cur, __cmsScaffold: false, sections: cur.sections.filter((_, i) => i !== index) }) : cur)
                    setActiveSectionIndex(Math.max(0, Math.min(index, sections.length - 2)))
                  }}
                />
              </div>
            )) : null}
          </div>
          </section>
          {saveError && <div className="cms-save-error grid gap-1 mt-3.5 px-3.5 py-3 border border-l-4 border-destructive rounded-md bg-destructive/5 text-foreground [&_strong]:text-sm [&_span]:text-sm [&_span]:wrap-break-word [&_small]:text-xs [&_small]:text-muted-foreground" role="alert"><strong>Changes were not saved.</strong><span>{saveError}</span><small>Your edits are still in this form. You can correct the issue and retry without losing the draft.</small></div>}
        </>}
      </section>
    </div>}
    </AdminDataContainer>
    </AdminWorkspaceGrid>
  </div>
}
