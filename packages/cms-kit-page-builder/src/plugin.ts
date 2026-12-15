import { route, type CmsPlugin } from '@cms-kit/core/plugin'
import { registerNavigationHooks } from '@cms-kit/navigation/hooks'
import { migrations } from './migrations.generated.js'
import * as adminContent from './api/admin-content.js'
import * as adminContentIndex from './api/admin-content-index.js'
import * as adminUiContent from './api/admin-ui-content.js'
import PageBuilderPage from './admin/PageBuilderPage.js'
import { saveDocument, savePageWithExecutor } from './documents.js'

/**
 * Page documents (sections, SEO, revisions), the site-global document and UI strings.
 * Registers the navigation hook so new "page" menus get a starter document.
 */
export function pageBuilderPlugin(): CmsPlugin {
  registerNavigationHooks({ savePage: async (slug, value, actor, execute) => {
    if (execute) await savePageWithExecutor(execute, slug, value, actor)
    else await saveDocument(`page:${slug}`, value, 'page', actor)
  } })
  return {
    id: 'page-builder',
    name: 'Page builder',
    version: '0.1.0',
    dependsOn: ['core', 'navigation', 'site-content'],
    migrations,
    requiredColumns: { pages: ['id', 'slug', 'status', 'render_cache'], site_global_state: ['id', 'value'], page_revisions: ['id', 'page_id', 'version', 'content'] },
    api: [route('admin/content', adminContent), route('admin/content/index', adminContentIndex), route('admin/ui-content', adminUiContent)],
    admin: {
      pages: [{ path: 'page-builder', title: 'Page builder', component: PageBuilderPage, roles: ['admin', 'editor'] }],
      nav: [
        { kind: 'link', key: 'page-builder', section: 'Website', label: 'Pages & layout', icon: 'panels', href: 'page-builder' },
      ],
    },
  }
}
