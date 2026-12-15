'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react'
import { Database, Globe, LogOut, Search, X, ExternalLink, LayoutDashboard } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { resolveIcon } from './icons.js'
import type { AdminNavEntry, CmsBranding } from '../plugin.js'
import { adminUrl } from '../client/config.js'
import { adminLogout } from '../client/auth.js'
import { getAdminProviderHealth, type ProviderHealth } from '../client/adminWorkspace.js'
import { AdminActionProvider, useAdminActions } from './AdminActionContext.js'
import { Input } from '../ui/input.js'
import { Button, buttonVariants } from '../ui/button.js'
import { cn } from '../utils.js'
import {
  AdminAppShell,
  AdminNavigationSidebar,
  AdminProviderFooter,
  AdminViewportGrid,
  AdminWorkspaceHeader,
  AdminNavigationLink,
  AdminNavigationGroupToggle,
  AdminNavigationChildLink,
  AdminNavigationSectionLabel,
} from './cms/index.js'

export type AdminNavItem = { label: string; href: string; icon?: LucideIcon }
export type AdminNavGroup =
  | { kind: 'link'; key: string; section: string; label: string; icon: LucideIcon; href: string }
  | { kind: 'group'; key: string; section: string; label: string; icon: LucideIcon; children: readonly AdminNavItem[] }

function buildGroups(nav: AdminNavEntry[], adminBase: string): AdminNavGroup[] {
  const full = (href: string) => (/^(?:[a-z]+:)?\/\//i.test(href) || href === adminBase || href.startsWith(`${adminBase}/`) ? href : `${adminBase}/${href.replace(/^\/+/, '')}`.replace(/\/+$/, ''))
  const entries = nav.flatMap<AdminNavGroup>((entry) => {
    if (entry.kind === 'link') return [{ kind: 'link', key: entry.key, section: entry.section.trim() || 'Other', label: entry.label, icon: resolveIcon(entry.icon), href: full(entry.href) }]
    const children = entry.children.map((child) => ({ label: child.label, href: full(child.href), icon: child.icon ? resolveIcon(child.icon) : undefined }))
    // A collapsible group with one destination adds a click without adding structure.
    if (children.length === 1) return [{ kind: 'link', key: entry.key, section: entry.section.trim() || 'Other', label: children[0].label, icon: children[0].icon ?? resolveIcon(entry.icon), href: children[0].href }]
    if (children.length === 0) return []
    return [{ kind: 'group', key: entry.key, section: entry.section.trim() || 'Other', label: entry.label, icon: resolveIcon(entry.icon), children }]
  })
  // Plugin registration order is not the same as the visual navigation order.
  // Bucket by section so links from separate plugins never create repeated headings.
  const sectionOrder = ['Workspace', 'Website', 'Content', 'Communication', 'Settings']
  const buckets = new Map<string, AdminNavGroup[]>()
  for (const entry of entries) {
    const section = entry.section.trim() || 'Other'
    const bucket = buckets.get(section) ?? []
    bucket.push(entry)
    buckets.set(section, bucket)
  }
  const orderedSections = [
    ...sectionOrder.filter((section) => buckets.has(section)),
    ...[...buckets.keys()].filter((section) => !sectionOrder.includes(section)),
  ]
  const orderedEntries = orderedSections.flatMap((section) => buckets.get(section) ?? [])
  return [{ kind: 'link', key: 'overview', section: 'Workspace', label: 'Overview', icon: LayoutDashboard, href: adminBase }, ...orderedEntries]
}

function routeParts(href: string) {
  try {
    const url = new URL(href, 'https://cms.local')
    return { pathname: url.pathname, params: url.searchParams }
  } catch {
    return { pathname: href, params: new URLSearchParams() }
  }
}

function isActivePath(pathname: string, searchParams: URLSearchParams, href: string) {
  const target = routeParts(href)
  if (target.pathname !== pathname) return false
  for (const [key, value] of target.params.entries()) {
    if (searchParams.get(key) !== value) return false
  }
  return target.params.size ? true : searchParams.size === 0
}

function parentIsActive(pathname: string, searchParams: URLSearchParams, children: readonly AdminNavItem[]) {
  return children.some((item) => isActivePath(pathname, searchParams, item.href))
}

function titleFromRoute(groups: readonly AdminNavGroup[], adminBase: string, pathname: string, searchParams: URLSearchParams) {
  for (const group of groups) {
    if (group.kind === 'link' && isActivePath(pathname, searchParams, group.href)) return group.label
    if (group.kind === 'group') {
      const item = group.children.find((child) => isActivePath(pathname, searchParams, child.href))
      if (item) return item.label
    }
  }
  for (const group of groups) {
    if (group.kind === 'link' && pathname.startsWith(`${routeParts(group.href).pathname}/`)) return group.label
    if (group.kind === 'group') {
      const item = group.children.find((child) => pathname === routeParts(child.href).pathname)
      if (item) return group.label
    }
  }
  return pathname === adminBase || pathname === `${adminBase}/` ? 'Overview' : pathname.startsWith(adminBase) ? 'CMS' : 'CMS'
}

export type ShellProps = { userEmail?: string; nav: AdminNavEntry[]; adminBase: string; branding: CmsBranding; children: ReactNode }
export default function Shell(props: ShellProps) {
  return <AdminActionProvider><ShellContent {...props} /></AdminActionProvider>
}

function ShellContent({ userEmail, nav, adminBase, branding, children }: ShellProps) {
  const GROUPS = useMemo(() => buildGroups(nav, adminBase), [nav, adminBase])
  const { dirty, execution } = useAdminActions()
  const pathname = usePathname() || '/'
  const searchParams = useSearchParams()
  const router = useRouter()
  const routeKey = `${pathname}?${searchParams.toString()}`
  // Keep the server render and the first browser render identical. Browser-only
  // preferences are restored in an effect after hydration to avoid mismatches.
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpenRoute, setMobileOpenRoute] = useState<string | null>(null)
  const mobileOpen = mobileOpenRoute === routeKey
  const [navigationQuery, setNavigationQuery] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ settings: true })
  const [preferencesReady, setPreferencesReady] = useState(false)
  const [welcomeOpen, setWelcomeOpen] = useState(false)
  const [welcomeStep, setWelcomeStep] = useState(0)
  const [providerHealth, setProviderHealth] = useState<ProviderHealth>({ mode: 'mysql-primary', note: 'Checking data provider health…' })

  const activeGroupKey = GROUPS.find((group) => group.kind === 'group' && parentIsActive(pathname, searchParams, group.children))?.key
  const expandedWithActive = useMemo(() => {
    if (!activeGroupKey) return expanded
    return expanded[activeGroupKey] ? expanded : { ...expanded, [activeGroupKey]: true }
  }, [activeGroupKey, expanded])

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem('cms-admin-sidebar') === 'collapsed')
      const savedGroups = localStorage.getItem('cms-admin-groups')
      if (savedGroups) {
        const parsed: unknown = JSON.parse(savedGroups)
        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
          setExpanded({ settings: true, ...(parsed as Record<string, boolean>) })
        }
      }
    } catch {
      // Sidebar preferences are optional; keep the deterministic defaults.
    } finally {
      setPreferencesReady(true)
    }
  }, [])

  useEffect(() => {
    if (!preferencesReady) return
    try { if (localStorage.getItem('ppg-cms-welcome-v2') !== 'done') setWelcomeOpen(true) }
    catch { setWelcomeOpen(true) }
  }, [preferencesReady])

  function closeWelcome() {
    try { localStorage.setItem('ppg-cms-welcome-v2', 'done') } catch { /* Welcome preference is optional. */ }
    setWelcomeOpen(false)
  }

  useEffect(() => {
    if (!welcomeOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeWelcome()
      if (event.key === 'ArrowRight') setWelcomeStep((step) => Math.min(3, step + 1))
      if (event.key === 'ArrowLeft') setWelcomeStep((step) => Math.max(0, step - 1))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [welcomeOpen])

  useEffect(() => {
    if (!preferencesReady) return
    try {
      localStorage.setItem('cms-admin-sidebar', collapsed ? 'collapsed' : 'expanded')
      localStorage.setItem('cms-admin-groups', JSON.stringify(expanded))
    } catch {
      // Sidebar preferences are optional.
    }
  }, [collapsed, expanded, preferencesReady])

  useEffect(() => {
    let active = true
    let lastRefreshAt = 0
    const refreshProviderHealth = (force = false) => {
      if (!active || document.visibilityState !== 'visible') return
      if (!force && Date.now() - lastRefreshAt < 5 * 60_000) return
      lastRefreshAt = Date.now()
      void getAdminProviderHealth()
        .then((payload) => {
          if (active && ['mysql-primary', 'unavailable'].includes(payload.mode)) setProviderHealth(payload)
        })
        .catch(() => {
          if (active) setProviderHealth({ mode: 'unavailable', note: 'Provider health check failed.' })
        })
    }
    refreshProviderHealth(true)
    const timer = window.setInterval(() => refreshProviderHealth(), 5 * 60_000)
    const onVisibilityChange = () => { if (document.visibilityState === 'visible') refreshProviderHealth(true) }
    const onFocus = () => refreshProviderHealth(true)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', onFocus)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  useEffect(() => {
    if (!mobileOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpenRoute(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [mobileOpen])

  const current = useMemo(() => titleFromRoute(GROUPS, adminBase, pathname, searchParams), [GROUPS, adminBase, pathname, searchParams])
  const compactSidebar = collapsed && !mobileOpen
  const visibleGroups = useMemo<AdminNavGroup[]>(() => {
    const query = navigationQuery.trim().toLocaleLowerCase()
    if (!query) return [...GROUPS]
    return GROUPS.flatMap<AdminNavGroup>((group): AdminNavGroup[] => {
      if (group.kind === 'link') return `${group.label} ${group.section}`.toLocaleLowerCase().includes(query) ? [group] : []
      const matchingChildren = group.children.filter((item) => `${item.label} ${item.href}`.toLocaleLowerCase().includes(query))
      if (`${group.label} ${group.section}`.toLocaleLowerCase().includes(query)) return [group]
      return matchingChildren.length ? [{ ...group, children: matchingChildren }] : []
    })
  }, [navigationQuery])

  function handleNavLinkClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.currentTarget.target === '_blank') return
    const destination = new URL(event.currentTarget.href, window.location.href)
    const currentUrl = new URL(window.location.href)
    const changesRoute = destination.pathname !== currentUrl.pathname || destination.search !== currentUrl.search
    if (dirty && changesRoute && !window.confirm('You have unsaved CMS changes. Leave this page and discard them?')) {
      event.preventDefault()
      return
    }
    setMobileOpenRoute(null)
  }

  function logout() {
    if (dirty && !window.confirm('You have unsaved CMS changes. Sign out and discard them?')) return
    setLoggingOut(true)
    try { sessionStorage.removeItem('cms-kit-welcome-shown-session-v1') } catch { /* Optional per-login guide preference. */ }
    void adminLogout()
      .catch(() => undefined)
      .finally(() => {
        router.replace(adminUrl('/login'))
        router.refresh()
      })
  }

  function toggleGroup(key: string) {
    setExpanded((currentState) => ({ ...currentState, [key]: !currentState[key] }))
  }

  function renderNavigation() {
    return (
      <nav id="cms-primary-navigation" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3" aria-label="Primary CMS navigation">
        {visibleGroups.map((group, index) => {
          const Icon = group.icon
          const active = group.kind === 'link'
            ? isActivePath(pathname, searchParams, group.href)
            : parentIsActive(pathname, searchParams, group.children)
          const isExpanded = group.kind === 'group' ? Boolean(navigationQuery.trim()) || Boolean(expandedWithActive[group.key]) : false
          const startsSection = index === 0 || visibleGroups[index - 1].section !== group.section
          const sectionCount = visibleGroups.filter((entry) => entry.section === group.section).length
          const childPanelId = `cms-nav-${group.key}`

          return (
            <div key={group.key}>
              {startsSection && sectionCount > 1 && !compactSidebar && <AdminNavigationSectionLabel>{group.section}</AdminNavigationSectionLabel>}
              {group.kind === 'link' ? (
                <AdminNavigationLink href={group.href} label={group.label} icon={Icon} active={active} compact={compactSidebar} onClick={handleNavLinkClick} />
              ) : (
                <>
                  <AdminNavigationGroupToggle
                    label={group.label}
                    icon={Icon}
                    active={active}
                    expanded={isExpanded}
                    compact={compactSidebar}
                    controls={childPanelId}
                    onClick={() => {
                      if (compactSidebar) {
                        setCollapsed(false)
                        setExpanded((state) => ({ ...state, [group.key]: true }))
                      } else toggleGroup(group.key)
                    }}
                  />
                  {!compactSidebar && isExpanded && (
                    <div id={childPanelId} className="ml-4 mt-1 space-y-1 border-border border-l pl-2">
                      {group.children.map((item) => {
                        const ItemIcon = item.icon
                        const itemActive = isActivePath(pathname, searchParams, item.href)
                        return <AdminNavigationChildLink key={item.href} href={item.href} label={item.label} icon={ItemIcon} active={itemActive} onClick={handleNavLinkClick} />
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )
        })}
        {visibleGroups.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground" role="status">No matching sections found.</p>}
      </nav>
    )
  }

  const showProviderBanner = providerHealth.mode === 'unavailable'

  return (
    <AdminAppShell collapsed={collapsed} mobileOpen={mobileOpen}>
      {mobileOpen && <button className="cms-admin-drawer-scrim fixed inset-0 z-40 m-0 h-full w-full rounded-none border-0 bg-black/50 p-0 shadow-none backdrop-blur-[1px] md:hidden" type="button" aria-label="Close navigation" onClick={() => setMobileOpenRoute(null)} />}
      <AdminNavigationSidebar>
        <div className={cn('flex min-h-16 items-center gap-3 border-border border-b px-3 py-3', compactSidebar && 'justify-center px-2')}>
          <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border-border bg-background p-1">
            {branding.logoSrc
              ? <Image src={branding.logoSrc} alt={branding.name} width={36} height={36} className="size-full object-contain" priority unoptimized />
              : <span className="text-base font-semibold text-primary" aria-hidden="true">{branding.name.slice(0, 1).toUpperCase()}</span>}
          </div>
          {!compactSidebar && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold leading-5">{branding.name}</p>
              <p className="truncate text-xs text-muted-foreground">{branding.tagline ?? 'Content management'}</p>
            </div>
          )}
          <Button className="ml-auto md:hidden" variant="ghost" size="icon" aria-label="Close navigation" onClick={() => setMobileOpenRoute(null)}>
            <X aria-hidden="true" />
          </Button>
        </div>

        {!compactSidebar && (
          <div className="border-border border-b p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="cms-navigation-search"
                type="search"
                className="admin-theme-search-input h-9 border-input bg-card pl-9 pr-8 text-foreground placeholder:text-muted-foreground"
                value={navigationQuery}
                onChange={(event) => setNavigationQuery(event.target.value)}
                placeholder="Search menu…"
                aria-label="Search CMS navigation"
                onKeyDown={(event) => { if (event.key === 'Escape') setNavigationQuery('') }}
              />
              {navigationQuery && (
                <Button className="absolute right-1 top-1/2 size-7 -translate-y-1/2" variant="ghost" size="icon" aria-label="Clear navigation search" onClick={() => setNavigationQuery('')}>
                  <X className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        )}

        {renderNavigation()}

        <div className={cn('grid gap-2 border-border border-t p-3', compactSidebar && 'px-2')}>
          <Link href={branding.websiteUrl ?? '/'} target="_blank" rel="noreferrer" title="Open public website" className={cn(buttonVariants({ variant: 'outline' }), 'w-full justify-start', compactSidebar && 'justify-center px-0')}>
            <Globe aria-hidden="true" />
            {!compactSidebar && <><span>View website</span><ExternalLink className="ml-auto size-3.5" aria-hidden="true" /></>}
          </Link>
          <Button type="button" variant="ghost" className={cn('w-full justify-start text-muted-foreground hover:text-primary', compactSidebar && 'justify-center px-0')} disabled={loggingOut} onClick={() => void logout()} title={compactSidebar ? 'Sign out' : undefined}>
            <LogOut aria-hidden="true" />
            {!compactSidebar && <span>{loggingOut ? 'Signing out…' : 'Sign out'}</span>}
          </Button>
        </div>
      </AdminNavigationSidebar>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <AdminWorkspaceHeader
          current={current}
          userEmail={userEmail}
          providerHealth={providerHealth}
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onToggleCollapsed={() => { setCollapsed((value) => !value); setNavigationQuery('') }}
          onOpenMobileNavigation={() => setMobileOpenRoute(routeKey)}
        />

        {showProviderBanner && (
          <div className={cn(
            'flex items-start gap-2 border-border border-b px-4 py-3 text-sm',
            'border border-destructive/30 bg-destructive/10 text-destructive',
          )} role={providerHealth.mode === 'unavailable' ? 'alert' : 'status'} aria-live="polite">
            <Database className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="m-0"><strong>MySQL database unavailable.</strong> CMS reads and writes require the configured MySQL database. Check DATABASE_URL and the Hostinger database connection before continuing.</p>
          </div>
        )}

        <AdminViewportGrid
          title={current}
          dirty={dirty}
          execution={execution}
          layout="single"
        >
          {children}
        </AdminViewportGrid>

        <AdminProviderFooter providerHealth={providerHealth} />
      </div>
      {welcomeOpen && (
        <div className="fixed inset-0 z-[500] grid place-items-center bg-slate-950/65 p-4 backdrop-blur-sm" role="presentation">
          <section className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="ppg-cms-welcome-title">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-7">
              <div className="flex min-w-0 items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Globe size={19} /></div><div className="min-w-0"><p className="m-0 truncate text-sm font-semibold">{branding.name}</p><p className="m-0 text-[10px] font-bold tracking-[.16em] text-muted-foreground">CMS QUICK START</p></div></div>
              <Button variant="ghost" size="icon" aria-label="Close welcome guide" onClick={closeWelcome}><X size={17} /></Button>
            </div>
            <div className="px-5 py-7 sm:px-8 sm:py-9">
              <div className="mb-6 flex gap-1.5" aria-label={`Step ${welcomeStep + 1} of 4`}>{[0,1,2,3].map((step) => <span key={step} className={cn('h-1 flex-1 rounded-full', step <= welcomeStep ? 'bg-primary' : 'bg-muted')} />)}</div>
              <p className="mb-2 text-[10px] font-bold tracking-[.18em] text-primary">{['01 · START HERE','02 · BUILD YOUR WEBSITE','03 · CONTROL VISIBILITY','04 · PUBLISH WITH CONFIDENCE'][welcomeStep]}</p>
              <h2 id="ppg-cms-welcome-title" className="mb-3 text-2xl font-semibold tracking-tight">{['Welcome to your website workspace','Edit every part of the website','Choose when the public site is visible','Your publishing workflow'][welcomeStep]}</h2>
              <p className="max-w-lg text-sm leading-7 text-muted-foreground">{[
                'Use Overview for a summary of your workspace. The sidebar groups the tools for pages, reusable content, recruitment, enquiries and configuration.',
                'Page Builder controls page sections and global design. Site Content manages repeatable records. Navigation, footer, website essentials and site configuration each have dedicated editors. Save drafts before publishing.',
                'Open Settings → Site configuration → Website identity. Switch between Live Mode and Parking Mode. Parking Mode displays your holding page to visitors while keeping the CMS and admin APIs available.',
                'Review the public website after publishing. Check mobile and desktop layouts, confirm links and forms, and keep your MySQL backup current. You can safely close this guide; your content remains in the database.'
              ][welcomeStep]}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-4 sm:px-7"><button type="button" className="text-xs font-semibold text-muted-foreground hover:text-foreground" onClick={closeWelcome}>Skip guide</button><div className="flex items-center gap-2">{welcomeStep > 0 && <Button variant="outline" onClick={() => setWelcomeStep((step) => Math.max(0,step-1))}>Back</Button>}{welcomeStep < 3 ? <Button onClick={() => setWelcomeStep((step) => Math.min(3,step+1))}>Continue <span aria-hidden="true">→</span></Button> : <Button onClick={closeWelcome}>Open workspace <span aria-hidden="true">✓</span></Button>}</div></div>
          </section>
        </div>
      )}
    </AdminAppShell>
  )
}
