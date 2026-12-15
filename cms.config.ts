import { createCms } from '@cms-kit/core/cms'
import { corePlugin } from '@cms-kit/core'
import { navigationPlugin } from '@cms-kit/navigation'
import { siteContentPlugin } from '@cms-kit/site-content'
import { pageBuilderPlugin } from '@cms-kit/page-builder'
import { settingsPlugin } from '@cms-kit/settings'
import { recruitmentPlugin } from '@cms-kit/recruitment'
import { portfolioPlugin } from '@cms-kit/portfolio'
import { ppgInquiriesPlugin } from './src/cms/ppg-inquiries-plugin'

export const cms = createCms({
  basePath: '/admin',
  apiBase: '/api/cms',
  branding: {
    name: 'People Pulse Global',
    tagline: 'Professional Services. Reliable People. Meaningful Impact.',
    logoSrc: '/img/ppg_logo.png',
    websiteUrl: process.env.NEXT_PUBLIC_SITE_URL || 'https://www.peoplepulseglobal.com',
  },
  plugins: [
    corePlugin(),
    navigationPlugin(),
    siteContentPlugin(),
    pageBuilderPlugin(),
    settingsPlugin(),
    recruitmentPlugin(),
    portfolioPlugin(),
    ppgInquiriesPlugin(),
  ],
})
