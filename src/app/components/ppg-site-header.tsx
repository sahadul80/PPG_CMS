import "server-only";
import { getNavigationTree, type NavNode, type NavGroupTree } from '@cms-kit/navigation/navigation'
import PpgSiteHeaderClient, { type MenuItem } from './ppg-site-header-client'
import { getSiteGlobal } from '@cms-kit/page-builder/documents'
import { mediaSource } from '@cms-kit/core/mediaUrl'

function visibleItems(nodes: NavNode[]): MenuItem[] {
  return nodes.flatMap((node) => {
    if (!node.visible) return []
    const children = visibleItems(node.children || [])
    const label = node.labelEn.trim()
    if (!label) return children
    if (node.menuType === 'folder' && children.length === 0) return []
    return [{
      id: String(node.id),
      label,
      href: node.menuType === 'folder' ? '#' : node.slug || '#',
      external: node.menuType === 'external',
      folder: node.menuType === 'folder',
      children,
    }]
  })
}


function record(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
  if (typeof value === 'string') { try { const parsed = JSON.parse(value); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {} } catch { return {} } }
  return {}
}
function english(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.trim() || fallback
  const candidate = record(value).en
  return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : fallback
}

export default async function PpgSiteHeader() {
  const [tree, global] = await Promise.all([
    getNavigationTree().catch(() => [] as NavGroupTree[]),
    getSiteGlobal().catch(() => null),
  ])
  const landing = tree.flatMap((group) => group.items).find((item) => item.slug === '/' || item.isLandingPage)
  const navItems = landing?.children?.length ? visibleItems(landing.children) : []
  const contactItem = navItems.find((node) => node.href === '/contact' || node.href.startsWith('/contact?'))
  const groups = navItems.filter((node) => node !== contactItem)
  const portfolio = record(record(global).portfolio)
  const brand = record(portfolio.brandIdentity)
  const identity = record(record(global).siteIdentity)
  const contact = record(record(global).contactInfo)
  const image = record(record(global).images)
  const emails = Array.isArray(portfolio.contactEmails) ? portfolio.contactEmails.map((item) => record(item)) : []
  const primaryEmail = String(emails.find((item) => String(item.id || '').toLowerCase() === 'info')?.email || (Array.isArray(contact.emails) ? contact.emails[0] : '') || '')
  const recruitmentContact = emails.find((item) => String(item.id || '').toLowerCase() === 'recruitment')
  const recruitmentEmail = String(recruitmentContact?.email || '')
  const clientProps = {
    groups,
    brandName: english(brand.name, english(identity.name, 'PEOPLE PULSE')),
    brandTagline: english(brand.tagline, english(brand.descriptor, 'GLOBAL LTD')),
    logo: mediaSource(brand.logo) || mediaSource(image.logo) || '/img/ppg_logo.png',
    toplineText: english(identity.description, 'UK-based professional services · People · Business · Community'),
    primaryEmail,
    recruitmentEmail,
    recruitmentLabel: String(recruitmentContact?.label || ''),
    homeLabel: landing?.labelEn?.trim() || 'Home',
    contactLabel: contactItem?.label || 'Contact',
    contactHref: contactItem?.href || '/contact',
  }
  return <PpgSiteHeaderClient {...clientProps} />
}
