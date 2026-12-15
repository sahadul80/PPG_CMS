import { route, type CmsPlugin } from '@cms-kit/core/plugin'
import { migrations } from './migrations.generated.js'
import * as adminSiteContent from './api/admin-site-content.js'
import * as feed from './api/feed.js'
import SiteContentPage from './admin/SiteContentPage.js'

/** Typed content collections (news, projects, notices, jobs, ...). Content type definitions live in `@cms-kit/core/content/components`. */
export function siteContentPlugin(): CmsPlugin {
  return {
    id: 'site-content',
    name: 'Site content',
    version: '0.1.0',
    dependsOn: ['core'],
    migrations,
    requiredColumns: { cms_content_items: ['id', 'component', 'slug', 'status', 'attributes'] },
    api: [route('admin/site-content', adminSiteContent), route('content', feed)],
    admin: {
      pages: [{ path: 'site-content', title: 'Site content', component: SiteContentPage, roles: ['admin', 'editor'] }],
      nav: [
        { kind: 'link', key: 'site-content', section: 'Content', label: 'Content collections', icon: 'news', href: 'site-content' },
      ],
    },
  }
}
