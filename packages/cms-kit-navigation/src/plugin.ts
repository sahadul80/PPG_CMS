import { route, type CmsPlugin } from '@cms-kit/core/plugin'
import { migrations } from './migrations.generated.js'
import * as adminNavigation from './api/admin-navigation.js'
import * as adminFooter from './api/admin-footer.js'
import * as publicNavigation from './api/navigation.js'
import * as publicFooter from './api/footer.js'
import NavigationPage from './admin/NavigationPage.js'
import FooterPage from './admin/FooterPage.js'

/** Navigation tree manager + footer navigation. Add `pageBuilderPlugin()` to scaffold page content for new menus. */
export function navigationPlugin(): CmsPlugin {
  return {
    id: 'navigation',
    name: 'Navigation',
    version: '0.1.0',
    dependsOn: ['core'],
    migrations,
    requiredColumns: { nav_groups: ['id', 'key'], nav_items: ['id', 'group_id', 'parent_id', 'href', 'menu_type', 'is_visible', 'sort_order', 'version', 'updated_at'] },
    api: [route('admin/navigation', adminNavigation), route('admin/footer', adminFooter), route('navigation', publicNavigation), route('footer', publicFooter)],
    admin: {
      pages: [
        { path: 'navigation', title: 'Navigation', component: NavigationPage, roles: ['admin', 'editor'] },
        { path: 'footer', title: 'Footer navigation', component: FooterPage, roles: ['admin', 'editor'] },
      ],
      nav: [
        { kind: 'link', key: 'navigation', section: 'Website', label: 'Navigation', icon: 'network', href: 'navigation' },
        { kind: 'link', key: 'footer', section: 'Website', label: 'Footer navigation', icon: 'panels', href: 'footer' },
      ],
    },
  }
}
