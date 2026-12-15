import type { CmsPlugin } from '@cms-kit/core/plugin'
import PortfolioPage from './admin/PortfolioPage.js'

/**
 * Company portfolio: brand identity, about / mission / vision / values, people and governance, custom properties.
 * Stored inside the page-builder's site-global document under `portfolio`, so it needs no tables of its own.
 */
export function portfolioPlugin(): CmsPlugin {
  return {
    id: 'portfolio',
    name: 'Company portfolio',
    version: '0.1.0',
    dependsOn: ['core', 'page-builder'],
    admin: {
      pages: [{ path: 'portfolio', title: 'Company portfolio', component: PortfolioPage, roles: ['admin', 'editor'] }],
      nav: [{ kind: 'link', key: 'portfolio', section: 'Website', label: 'Company portfolio', icon: 'building', href: 'portfolio' }],
    },
  }
}
