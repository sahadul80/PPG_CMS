import type { ExternalValue } from '@cms-kit/core/types/json'
/** Shared (client + server) definition of every manageable content component. */
export type ContentComponent = 'project' | 'news' | 'service' | 'operation' | 'reason' | 'enterprise' | 'partner-agency' | 'health-service' | 'loan-product' | 'product' | 'team' | 'notice' | 'report' | 'job' | 'success-story' | 'stat'
export type FieldType = 'text' | 'textarea' | 'date' | 'number' | 'select' | 'url' | 'image' | 'email' | 'color'
export type FieldDef = {
  key: string            // bilingual fields are stored as `${key}_en` / `${key}_bn`
  label: string
  type: FieldType
  bilingual?: boolean
  required?: boolean
  options?: string[]
  max?: number
  help?: string
  group?: string
}
export type ComponentDef = { key: ContentComponent; label: string; plural: string; description: string; fields: FieldDef[] }

const core = (dateLabel = 'Publish date'): FieldDef[] => [
  { key: 'title', label: 'Title', type: 'text', bilingual: true, required: true, max: 200 },
  { key: 'summary', label: 'Summary', type: 'textarea', bilingual: true, max: 600 },
  { key: 'body', label: 'Details', type: 'textarea', bilingual: true, max: 20000 },
  { key: 'image', label: 'Image URL', type: 'image', help: 'Use an HTTPS image URL from a source you are allowed to use (for example Unsplash), or an uploaded media URL. Replace demo stock photos with approved organizational photos before publishing factual field reports.' },
  { key: 'date', label: dateLabel, type: 'date', required: true },
]

export const COMPONENTS: Record<ContentComponent, ComponentDef> = {
  project: {
    key: 'project', label: 'Project', plural: 'Projects', description: 'Community initiatives, campaigns and company projects.', fields: [
      ...core('Start / publish date'),
      { key: 'projectStatus', label: 'Project status', type: 'select', options: ['Ongoing', 'Completed', 'Planned'] },
      { key: 'location', label: 'Location', type: 'text', bilingual: true, max: 200 },
      { key: 'partner', label: 'Partner / collaborator', type: 'text', max: 200 },
      { key: 'endDate', label: 'End date', type: 'date' },
      { key: 'participants', label: 'Participants / people supported', type: 'number' },
    ]
  },
  news: {
    key: 'news', label: 'News item', plural: 'News', description: 'Company news, announcements and service updates.', fields: [
      ...core('Publication date'),
      { key: 'displayOrder', label: 'Landing card order (optional)', type: 'number', help: 'Lower numbers appear first in the homepage News Rail. Leave blank to sort by publication date.' },
      { key: 'category', label: 'News category', type: 'text', bilingual: true, max: 120 },
      { key: 'source', label: 'Source / reference', type: 'text', max: 200 },
    ]
  },
  service: {
    key: 'service', label: 'Service', plural: 'Services', description: 'People Pulse Global service catalogue entries. Use Publish under page to attach child services to a service page.', fields: [
      ...core('Publish / review date'),
      { key: 'number', label: 'Service number', type: 'text', max: 12 },
      { key: 'sicCode', label: 'SIC code', type: 'text', max: 20 },
      { key: 'tagline', label: 'Service tagline', type: 'text', max: 240 },
      { key: 'serviceCategory', label: 'Service category', type: 'text', max: 160, help: 'For nested offerings, enter the category heading shown in the website service explorer.' },
      { key: 'categoryDescription', label: 'Category description', type: 'textarea', max: 600, help: 'Short introduction displayed under the category heading.' },
      { key: 'features', label: 'Service features', type: 'textarea', max: 8000, help: 'Enter one feature per line. These appear as the service detail feature list.' },
      { key: 'audiences', label: 'Who the service supports', type: 'textarea', max: 4000, help: 'Enter one audience per line.' },
      { key: 'sectors', label: 'Relevant sectors', type: 'textarea', max: 4000, help: 'Enter one sector per line.' },
      { key: 'employerNote', label: 'Employer information', type: 'textarea', max: 2000 },
      { key: 'candidateNote', label: 'Candidate / participant information', type: 'textarea', max: 2000 },
      { key: 'commitment', label: 'Service commitment', type: 'textarea', max: 3000 },
      { key: 'goal', label: 'Service outcome', type: 'textarea', max: 2000 },
      { key: 'imageAlt', label: 'Image alternative text', type: 'text', max: 300 },
      { key: 'cleaningVideoType', label: 'Service video type', type: 'select', options: ['none', 'upload', 'youtube'] },
      { key: 'cleaningVideoUrl', label: 'Service video URL', type: 'url' },
      { key: 'sectionWidth', label: 'Section width', type: 'select', options: ['default', 'narrow', 'standard', 'wide', 'full'], group: 'Service section appearance & responsive design' },
      { key: 'sectionMaxWidth', label: 'Maximum width (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMinHeight', label: 'Minimum height (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionTextAlign', label: 'Text alignment', type: 'select', options: ['left', 'center', 'right'], group: 'Service section appearance & responsive design' },
      { key: 'sectionPaddingTop', label: 'Top padding (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionPaddingBottom', label: 'Bottom padding (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionPaddingInline', label: 'Side padding (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMarginTop', label: 'Top margin (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMarginBottom', label: 'Bottom margin (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionGap', label: 'Component gap (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionBackgroundColor', label: 'Light background colour', type: 'text', max: 7, help: 'Optional hex colour, for example #ffffff.', group: 'Service section appearance & responsive design' },
      { key: 'sectionBackgroundColorDark', label: 'Dark background colour', type: 'text', max: 7, help: 'Optional hex colour, for example #172630.', group: 'Service section appearance & responsive design' },
      { key: 'sectionTextColor', label: 'Light text colour', type: 'text', max: 7, group: 'Service section appearance & responsive design' },
      { key: 'sectionTextColorDark', label: 'Dark text colour', type: 'text', max: 7, group: 'Service section appearance & responsive design' },
      { key: 'sectionBorderColor', label: 'Border colour', type: 'text', max: 7, group: 'Service section appearance & responsive design' },
      { key: 'sectionBorderWidth', label: 'Border width (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionBorderRadius', label: 'Corner radius (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionShadow', label: 'Shadow', type: 'select', options: ['none', 'soft', 'medium', 'strong'], group: 'Service section appearance & responsive design' },
      { key: 'sectionOverflow', label: 'Overflow', type: 'select', options: ['visible', 'hidden', 'clip'], group: 'Service section appearance & responsive design' },
      { key: 'sectionHideOnMobile', label: 'Mobile visibility', type: 'select', options: ['show', 'hide'], group: 'Service section appearance & responsive design' },
      { key: 'sectionHideOnDesktop', label: 'Desktop visibility', type: 'select', options: ['show', 'hide'], group: 'Service section appearance & responsive design' },
      { key: 'sectionAnimation', label: 'Section animation', type: 'select', options: ['none', 'fade', 'fade-up', 'slide-left', 'slide-right', 'scale'], group: 'Service section appearance & responsive design' },
      { key: 'sectionAnimationDuration', label: 'Animation duration (ms)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionAnimationDelay', label: 'Animation delay (ms)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMobileWidth', label: 'Mobile content width', type: 'select', options: ['full', 'contained'], group: 'Service section appearance & responsive design' },
      { key: 'sectionMobileMaxWidth', label: 'Mobile max width (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMobileMinHeight', label: 'Mobile minimum height (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMobileTextAlign', label: 'Mobile text alignment', type: 'select', options: ['left', 'center', 'right'], group: 'Service section appearance & responsive design' },
      { key: 'sectionMobilePaddingTop', label: 'Mobile top padding (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMobilePaddingBottom', label: 'Mobile bottom padding (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMobilePaddingInline', label: 'Mobile side padding (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMobileMarginTop', label: 'Mobile top margin (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMobileMarginBottom', label: 'Mobile bottom margin (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMobileGap', label: 'Mobile component gap (px)', type: 'number', group: 'Service section appearance & responsive design' },
      { key: 'sectionMobileColumns', label: 'Mobile card/grid columns', type: 'select', options: ['1', '2'], group: 'Service section appearance & responsive design' },
    ]
  },
  operation: {
    key: 'operation', label: 'Service process', plural: 'Service processes', description: 'Reusable service-delivery workflows and their ordered steps.', fields: [
      ...core('Review date').filter((field) => field.key !== 'image'),
      { key: 'steps', label: 'Process steps', type: 'textarea', required: true, max: 8000, help: 'Enter one step per line. The People Pulse process carousel uses this ordered list.' },
      { key: 'displayOrder', label: 'Display order', type: 'number' },
      { key: 'icon', label: 'Icon name', type: 'text', max: 60 },
    ]
  },
  reason: {
    key: 'reason', label: 'Company strength', plural: 'Why choose People Pulse', description: 'Reusable company strengths and differentiators for homepage and about sections.', fields: [
      ...core('Review date').filter((field) => field.key !== 'image' && field.key !== 'body'),
      { key: 'icon', label: 'Icon name', type: 'text', max: 60 },
      { key: 'displayOrder', label: 'Display order', type: 'number' },
    ]
  },
  enterprise: {
    key: 'enterprise', label: 'Business profile', plural: 'Business profiles', description: 'Company, client and business profile entries.', fields: [
      ...core(),
      { key: 'category', label: 'Enterprise category', type: 'text', bilingual: true, max: 120 },
      { key: 'link', label: 'Enquiry / website link', type: 'url' },
    ]
  },
  'partner-agency': {
    key: 'partner-agency', label: 'Business partner', plural: 'Business partners', description: 'Business partners, suppliers and service collaborators.', fields: [
      ...core(),
      { key: 'partnerType', label: 'Partner type', type: 'text', bilingual: true, max: 120 },
      { key: 'website', label: 'Official website', type: 'url' },
    ]
  },
  'health-service': {
    key: 'health-service', label: 'Professional service', plural: 'Professional services', description: 'Professional services and service information.', fields: [
      ...core(),
      { key: 'serviceType', label: 'Service type', type: 'text', bilingual: true, max: 120 },
      { key: 'availability', label: 'Availability / service note', type: 'text', bilingual: true, max: 300 },
    ]
  },
  'loan-product': {
    key: 'loan-product', label: 'Service package', plural: 'Service packages', description: 'Service packages, scope and enquiry guidance.', fields: [
      ...core(),
      { key: 'category', label: 'Service category', type: 'text', bilingual: true, max: 120 },
      { key: 'terms', label: 'Scope / pricing note', type: 'text', bilingual: true, max: 500 },
      { key: 'eligibility', label: 'Requirements / suitability', type: 'textarea', bilingual: true, max: 1200 },
      { key: 'repayment', label: 'Delivery / next steps', type: 'textarea', bilingual: true, max: 1200 },
      { key: 'link', label: 'Enquiry link', type: 'url' },
    ]
  },
  product: {
    key: 'product', label: 'Product / Service', plural: 'Products & Services', description: 'Additional company products and service listings.', fields: [
      ...core(),
      { key: 'category', label: 'Category', type: 'text', bilingual: true, max: 120 },
      { key: 'terms', label: 'Terms / pricing', type: 'text', bilingual: true, max: 300 },
      { key: 'link', label: 'Call-to-action link', type: 'url' },
    ]
  },
  team: {
    key: 'team', label: 'Team member', plural: 'Team', description: 'Directors, managers and operational team members.', fields: [
      ...core('Joined / publish date').filter((f) => f.key !== 'summary'),
      { key: 'role', label: 'Role / designation', type: 'text', bilingual: true, required: true, max: 160 },
      { key: 'group', label: 'Group', type: 'select', options: ['Directors', 'Management', 'Recruitment', 'Operations', 'Staff'], required: true },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'phone', label: 'Phone', type: 'text', max: 40 },
      { key: 'order', label: 'Display order', type: 'number' },
    ]
  },
  notice: {
    key: 'notice', label: 'Notice', plural: 'Notices', description: 'Public notices.', fields: [
      ...core('Notice date'),
      { key: 'file', label: 'Attachment path', type: 'url' },
    ]
  },
  report: {
    key: 'report', label: 'Report', plural: 'Reports', description: 'Published reports.', fields: [
      ...core('Published date'),
      { key: 'file', label: 'Report file path', type: 'url', required: true },
      { key: 'category', label: 'Report category', type: 'text', bilingual: true, max: 120 },
    ]
  },
  job: {
    key: 'job', label: 'Job post', plural: 'Job vacancies', description: 'Career opportunities.', fields: [
      ...core('Posted date'),
      { key: 'deadline', label: 'Application deadline', type: 'date', required: true },
      { key: 'category', label: 'Job category', type: 'text', bilingual: true, max: 120, help: 'Group related vacancies together in the applicant notification inbox (for example: Programme, Finance, Field Operations).' },
      { key: 'location', label: 'Location', type: 'text', bilingual: true, max: 200 },
      { key: 'employmentType', label: 'Employment type', type: 'select', options: ['Full-time', 'Part-time', 'Contract', 'Internship'] },
      { key: 'vacancies', label: 'Vacancies', type: 'number' },
      { key: 'salary', label: 'Salary', type: 'text', max: 120 },
      { key: 'file', label: 'Job circular attachment (PDF)', type: 'url', help: 'Optional: add the approved job circular PDF for applicants to review.' },
    ]
  },
  'success-story': {
    key: 'success-story', label: 'Case study', plural: 'Case studies', description: 'Approved client stories, outcomes and project case studies.', fields: [
      ...core().map((field) => field.key === 'image' ? { ...field, required: true, help: 'Choose an approved image from the media library. Public case-study cards use image and title.' } : field),
      { key: 'displayOrder', label: 'Landing gallery order (optional)', type: 'number', help: 'Lower numbers appear first in the homepage Case Studies Gallery. Leave blank to sort by publication date.' },
      { key: 'category', label: 'Story category', type: 'text', bilingual: true, max: 120 },
      { key: 'source', label: 'Source / reference', type: 'text', max: 200 },
    ]
  },
  stat: {
    key: 'stat', label: 'Statistic', plural: 'Statistics', description: 'A reusable metric for statistics sections and impact dashboards.', fields: [
      ...core('Metric date').filter((field) => field.key !== 'body' && field.key !== 'image'),
      { key: 'value', label: 'Display value', type: 'text', required: true, max: 40, help: 'Examples: 125+, 92%, 1.2M. Enter the exact display format.' },
      { key: 'icon', label: 'Icon', type: 'select', options: ['', 'heart', 'leaf', 'book', 'scale', 'users', 'sun', 'droplets', 'briefcase', 'coins', 'building', 'megaphone', 'mail', 'map-pin', 'shield', 'play', 'arrow', 'check', 'home'] },
      { key: 'illustration', label: 'Illustration preset', type: 'select', options: ['', 'mission', 'vision', 'values', 'heart', 'book', 'users', 'sprout', 'store', 'career', 'education'] },
      { key: 'image', label: 'Custom illustration image', type: 'image', help: 'Optional image that replaces the selected icon or illustration.' },
      { key: 'displayOrder', label: 'Display order', type: 'number' },
    ]
  }
}

/** Components an admin can attach to a navigation menu (at least one is mandatory). */
export const MENU_COMPONENTS: ContentComponent[] = ['service', 'project', 'product', 'team']
/** "News" is the date-sorted collection of these components. */
export const NEWS_COMPONENTS: ContentComponent[] = ['news', 'project', 'notice', 'report', 'job']
export const SUCCESS_STORY_COMPONENTS: ContentComponent[] = ['success-story']

/**
 * Content types that belong to the People Pulse Global CMS. The shared toolkit
 * still defines additional generic component schemas for compatibility, but
 * the PPG Site Content API must never expose or accept those unrelated types.
 */
export const PPG_CONTENT_COMPONENTS: ContentComponent[] = [
  'service', 'operation', 'reason', 'project', 'news', 'team', 'notice', 'report', 'job', 'success-story', 'stat',
]
const ppgContentComponentSet = new Set<string>(PPG_CONTENT_COMPONENTS)
export function isPpgContentComponent(value: ExternalValue): value is ContentComponent {
  return typeof value === 'string' && ppgContentComponentSet.has(value)
}

/**
 * Each content type has a stable, editable collection page. Content editors may
 * choose another CMS page as the parent, in which case links inherit that menu
 * hierarchy (for example /about-us/our-team/field-worker).
 */
export type ContentCollectionRoute = {
  slug: string
  component: ContentComponent
  title: { en: string; bn: string }
  heading: { en: string; bn: string }
  subtitle: { en: string; bn: string }
}

/** Default collection pages. Replace or extend with `setContentCollectionRoutes()` at start-up. */
export const CONTENT_COLLECTION_ROUTES: ContentCollectionRoute[] = [
  { slug: '/community', component: 'project', title: { en: 'Community initiatives', bn: 'Community initiatives' }, heading: { en: 'Community initiatives', bn: 'Community initiatives' }, subtitle: { en: 'Community and business support initiatives.', bn: 'Community and business support initiatives.' } },
  { slug: '/news', component: 'news', title: { en: 'News & updates', bn: 'News & updates' }, heading: { en: 'News & updates', bn: 'News & updates' }, subtitle: { en: 'Company news and service updates.', bn: 'Company news and service updates.' } },
  { slug: '/services', component: 'service', title: { en: 'Services', bn: 'Services' }, heading: { en: 'Our services', bn: 'Our services' }, subtitle: { en: 'Recruitment, temporary staffing, cleaning, business support and visa assistance.', bn: 'Recruitment, temporary staffing, cleaning, business support and visa assistance.' } },
  { slug: '/careers', component: 'job', title: { en: 'Careers', bn: 'Careers' }, heading: { en: 'Current vacancies', bn: 'Current vacancies' }, subtitle: { en: 'Explore current employment opportunities.', bn: 'Explore current employment opportunities.' } },
  { slug: '/community/case-studies', component: 'success-story', title: { en: 'Case studies', bn: 'Case studies' }, heading: { en: 'Case studies', bn: 'Case studies' }, subtitle: { en: 'Approved company and community case studies.', bn: 'Approved company and community case studies.' } },
  { slug: '/about/service-approach', component: 'operation', title: { en: 'Our service approach', bn: 'Our service approach' }, heading: { en: 'How we work', bn: 'How we work' }, subtitle: { en: 'A clear, responsible process for every service.', bn: 'A clear, responsible process for every service.' } },
  { slug: '/about/team', component: 'team', title: { en: 'Our team', bn: 'Our team' }, heading: { en: 'Our team', bn: 'Our team' }, subtitle: { en: 'Meet the People Pulse Global team.', bn: 'Meet the People Pulse Global team.' } },
  { slug: '/notices', component: 'notice', title: { en: 'Notices', bn: 'Notices' }, heading: { en: 'Notices', bn: 'Notices' }, subtitle: { en: 'Company notices and announcements.', bn: 'Company notices and announcements.' } },
  { slug: '/resources', component: 'report', title: { en: 'Resources', bn: 'Resources' }, heading: { en: 'Resources', bn: 'Resources' }, subtitle: { en: 'Published resources and documents.', bn: 'Published resources and documents.' } },
  { slug: '/about/impact', component: 'stat', title: { en: 'Impact', bn: 'Impact' }, heading: { en: 'Impact', bn: 'Impact' }, subtitle: { en: 'Company and community impact information.', bn: 'Company and community impact information.' } },
]

export function setContentCollectionRoutes(routes: ContentCollectionRoute[]) {
  CONTENT_COLLECTION_ROUTES.splice(0, CONTENT_COLLECTION_ROUTES.length, ...routes)
  for (const route of routes) DEFAULT_CONTENT_PARENT[route.component] = route.slug
}

export const DEFAULT_CONTENT_PARENT: Record<ContentComponent, string> = {
  ...Object.fromEntries(CONTENT_COLLECTION_ROUTES.map((route) => [route.component, route.slug])),
  reason: '/',
} as Record<ContentComponent, string>

/** Canonical root collection routes are also the fixed parents for their detail records. */
export const FIXED_CONTENT_PARENT: Partial<Record<ContentComponent, string>> = {
  news: '/news',
  'success-story': '/community/case-studies',
}

export function getDefaultContentParent(component: ContentComponent): string {
  return FIXED_CONTENT_PARENT[component] || DEFAULT_CONTENT_PARENT[component] || '/'
}

export function getContentCollectionRoute(slug: string) {
  return CONTENT_COLLECTION_ROUTES.find((route) => route.slug === slug)
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Flat storage keys for a component: bilingual fields expand to _en/_bn. */
export function storageKeys(def: ComponentDef) {
  return def.fields.flatMap((f) => (f.bilingual ? [`${f.key}_en`, `${f.key}_bn`] : [f.key]))
}
export const CORE_KEYS = ['title_en', 'title_bn', 'summary_en', 'summary_bn', 'body_en', 'body_bn', 'image', 'date']
export type ContentValues = Record<string, string>
export type ContentRecord = { id: number; component: ContentComponent; slug: string; status: 'published' | 'draft' | 'hidden'; values: ContentValues; publishedAt: string; updatedAt: string }
export type FeedItem = { id: number; component: ContentComponent; slug: string; title: { en: string; bn: string }; summary: { en: string; bn: string }; image?: string; date: string; href?: string; deadline?: string; projectStatus?: string; location?: { en: string; bn: string }; employmentType?: string; vacancies?: string; salary?: string; attachment?: string; category?: { en: string; bn: string }; metricValue?: string; icon?: string; illustration?: string; metadata?: Array<{ label: string; value: string }> }
