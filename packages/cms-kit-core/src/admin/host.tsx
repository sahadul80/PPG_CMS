import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowUpRight, ExternalLink } from 'lucide-react'
import type { CmsInstance } from '../plugin.js'
import type { CmsClientConfig } from '../client/config.js'
import { getAdminSession, hasAdminRole } from '../server/adminAuth.js'
import { normalizeSharedThemeMode, SHARED_THEME_MODE_COOKIE } from '../theme/sharedThemeMode.js'
import AdminThemeShell from './AdminThemeShell.js'
import CmsClientBootstrap from './ClientBootstrap.js'
import Shell from './Shell.js'
import LoginPage from './LoginPage.js'

export function clientConfigFor(cms: CmsInstance): CmsClientConfig {
  return {
    apiBase: cms.apiBase,
    adminBase: cms.basePath,
    branding: cms.branding,
    plugins: Object.fromEntries(cms.plugins.filter((plugin) => plugin.clientConfig).map((plugin) => [plugin.id, plugin.clientConfig!])),
  }
}

function Home({ cms }: { cms: CmsInstance }) {
  const sections = new Map<string, Array<{ label: string; href: string }>>()
  for (const entry of cms.adminNav()) {
    const links = entry.kind === 'link' ? [{ label: entry.label, href: entry.href }] : entry.children
    const current = sections.get(entry.section) ?? []
    sections.set(entry.section, [...current, ...links])
  }
  const allLinks = [...sections.values()].flat()
  const hrefFor = (href: string) => /^(?:[a-z]+:)?\/\//i.test(href) || href === cms.basePath || href.startsWith(`${cms.basePath}/`) ? href : `${cms.basePath}/${href.replace(/^\/+/, '')}`.replace(/\/+$/, '')
  return (
    <div className="mx-auto grid w-full max-w-7xl gap-5">
      <header className="overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Administration workspace</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Overview</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Manage the People Pulse Global website, content, services, recruitment and enquiries from one place. Choose a workspace below to continue.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={hrefFor('page-builder')} className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">Edit website pages <ArrowUpRight className="ml-2 size-4" aria-hidden="true" /></Link>
          <Link href={cms.branding.websiteUrl ?? '/'} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted">View public website <ExternalLink className="ml-2 size-4" aria-hidden="true" /></Link>
        </div>
      </header>
      <section aria-label="Workspace summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Installed modules</p><p className="mt-1 text-2xl font-semibold tabular-nums">{cms.plugins.length}</p><p className="mt-1 text-xs text-muted-foreground">Active CMS extensions</p></div>
        <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Workspace links</p><p className="mt-1 text-2xl font-semibold tabular-nums">{allLinks.length}</p><p className="mt-1 text-xs text-muted-foreground">Available management areas</p></div>
        <div className="col-span-2 rounded-xl border border-border bg-card p-4 sm:col-span-1"><p className="text-xs text-muted-foreground">Workspace groups</p><p className="mt-1 text-2xl font-semibold tabular-nums">{sections.size}</p><p className="mt-1 text-xs text-muted-foreground">Organised by task</p></div>
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        {[...sections.entries()].map(([name, links]) => (
          <section key={name} className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold text-foreground">{name}</h2><span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">{links.length} areas</span></div>
            <div className="grid gap-2 sm:grid-cols-2">
              {links.map((entry) => (
                <Link key={entry.href} href={hrefFor(entry.href)} className="group flex min-h-12 min-w-0 items-center justify-between gap-3 rounded-lg border border-border/80 px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="min-w-0 break-words">{entry.label}</span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{cms.branding.name} · {cms.plugins.map((plugin) => plugin.name).join(' · ')}</p>
    </div>
  )
}

/**
 * Server component for the host's `app/admin/[[...slug]]/page.tsx`.
 * Handles the login screen, session checks, role checks and rendering of the matching plugin page.
 */
export async function CmsAdmin({ cms, params }: { cms: CmsInstance; params: { slug?: string[] } | Promise<{ slug?: string[] }> }): Promise<ReactNode> {
  const { slug = [] } = await params
  const path = slug.join('/')
  const mode = normalizeSharedThemeMode((await cookies()).get(SHARED_THEME_MODE_COOKIE)?.value)
  const config = clientConfigFor(cms)
  const session = await getAdminSession()

  if (path === 'login') {
    if (session) redirect(cms.basePath)
    return <CmsClientBootstrap config={config}><AdminThemeShell initialMode={mode}><LoginPage /></AdminThemeShell></CmsClientBootstrap>
  }
  if (!session) redirect(`${cms.basePath}/login`)

  let body: ReactNode
  if (path === '') {
    // Overview is rendered inside the same authenticated shell as every module.
    body = <Home cms={cms} />
  } else {
    const page = cms.adminPages().find((candidate) => candidate.path === path)
    if (!page) notFound()
    if (page.roles && !hasAdminRole(session, ...page.roles)) redirect(cms.basePath)
    const Page = page.component
    body = <Page role={session.role} email={session.email} />
  }
  return (
    <CmsClientBootstrap config={config}>
      <AdminThemeShell initialMode={mode}>
        <Shell userEmail={session.email} nav={cms.adminNav()} adminBase={cms.basePath} branding={cms.branding}>{body}</Shell>
      </AdminThemeShell>
    </CmsClientBootstrap>
  )
}
