import { route, type CmsPlugin } from '@cms-kit/core/plugin'
import { migrations } from './migrations.generated.js'
import * as adminSiteConfig from './api/admin-site-config.js'
import * as adminWebsiteEssentials from './api/admin-website-essentials.js'
import * as websiteEssentials from './api/website-essentials.js'
import SettingsPage from './admin/SettingsPage.js'
import WebsiteEssentialsPage from './admin/WebsiteEssentialsPage.js'
import SiteConfigurationPage from './admin/SiteConfigurationPage.js'

/** Site configuration (identity, locales), website essentials (socials, documents, staff, locations), CMS users and theme typography. */
export function settingsPlugin(): CmsPlugin {
  return {
    id: 'settings',
    name: 'Settings',
    version: '0.1.0',
    dependsOn: ['core', 'site-content'],
    migrations,
    requiredColumns: { cms_site_config: ['site_id'] },
    api: [route('admin/site-config', adminSiteConfig), route('admin/website-essentials', adminWebsiteEssentials), route('website-essentials', websiteEssentials)],
    admin: {
      pages: [
        { path: 'settings', title: 'Settings', component: SettingsPage, roles: ['admin'] },
        { path: 'website-essentials', title: 'Website essentials', component: WebsiteEssentialsPage, roles: ['admin', 'editor'] },
        { path: 'site-configuration', title: 'Site configuration', component: SiteConfigurationPage, roles: ['admin'] },
      ],
      nav: [
        { kind: 'link', key: 'website-essentials', section: 'Website', label: 'Website essentials', icon: 'globe', href: 'website-essentials' },
        { kind: 'link', key: 'site-configuration', section: 'Settings', label: 'Site configuration', icon: 'settings', href: 'site-configuration' },
        { kind: 'link', key: 'settings', section: 'Settings', label: 'Users & theme', icon: 'users', href: 'settings' },
      ],
    },
  }
}
