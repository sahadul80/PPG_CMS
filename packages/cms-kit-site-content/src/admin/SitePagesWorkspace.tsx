'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ExternalLink, FileText, Home, Plus, RefreshCw } from 'lucide-react'
import { Button } from '@cms-kit/core/ui/button'
import { AdminErrorState, PageLoading, SectionToolbar } from '@cms-kit/core/admin/AdminCommon'
import { AdminDataContainer } from '@cms-kit/core/admin/cms/index'
import { getPageIndex, type PageIndexItem } from '../page-index-client.js'

export default function SitePagesWorkspace() {
  const [pages, setPages] = useState<PageIndexItem[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    return getPageIndex()
      .then((result) => setPages(result.availablePages ?? []))
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load website pages.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { void load() }, [load])

  const visiblePages = useMemo(() => [...pages]
    .sort((a, b) => {
      if (a.slug === '/') return -1
      if (b.slug === '/') return 1
      if (a.navigationSortPath && b.navigationSortPath) return a.navigationSortPath.localeCompare(b.navigationSortPath) || a.slug.localeCompare(b.slug)
      if (a.navigationSortPath) return -1
      if (b.navigationSortPath) return 1
      return a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug)
    })
    .filter((page) => !query.trim() || `${page.slug} ${page.title.en} ${page.title.bn} ${page.navigationPath || ''}`.toLowerCase().includes(query.trim().toLowerCase())), [pages, query])

  return <div className="admin-page-stack min-w-0">
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-muted/25 p-3">
      <div className="grid min-w-0 gap-1">
        <strong className="text-sm">Homepage and internal pages</strong>
        <p className="admin-small-note">Edit page sections and layouts in Page Builder. New Page menu items create their matching page automatically.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw size={14} />Refresh</Button>
        <a href="/admin/navigation" className="inline-flex min-h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted"><Plus size={14} />Add internal page</a>
        <a href="/admin/page-builder" className="inline-flex min-h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted">Open Page Builder</a>
      </div>
    </div>

    <AdminDataContainer
      label="Homepage and internal page documents"
      bodyScroll="auto"
      headerContent={<SectionToolbar title={`Website pages (${visiblePages.length})`} search={query} onSearch={setQuery} searchPlaceholder="Search page title, route or navigation path…" />}
      footer={<div className="px-2 text-xs text-muted-foreground">Select “Edit page” to open the document in Page Builder. Visibility in navigation is separate from direct page publication.</div>}
      minHeight="320px"
      height="min(78dvh, 800px)"
    >
      {loading && !pages.length ? <PageLoading rows={5} /> : error ? <AdminErrorState message={error} onRetry={() => void load()} /> : visiblePages.length ? (
        <div className="grid min-w-0 gap-2 p-3">
          {visiblePages.map((page) => {
            const isHome = page.slug === '/'
            const title = isHome ? 'Homepage' : page.navigationLabel || page.title.en || page.slug
            const editorHref = `/admin/page-builder?slug=${encodeURIComponent(page.slug)}`
            return <article key={page.slug} className="grid min-w-0 gap-2 rounded-lg border border-border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">{isHome ? <Home size={17} /> : <FileText size={17} />}</span>
                <div className="grid min-w-0 gap-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <strong className="text-sm">{title}</strong>
                    {isHome && <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[0.7rem] font-semibold text-primary">Home route</span>}
                    <span className="rounded-full border border-border px-2 py-0.5 text-[0.7rem] text-muted-foreground">{page.status}</span>
                    {page.navigationVisible === false && <span className="rounded-full border border-border px-2 py-0.5 text-[0.7rem] text-muted-foreground">Hidden in navigation</span>}
                  </div>
                  <code className="break-all text-xs text-muted-foreground">{page.slug}</code>
                  {page.navigationPath && <span className="text-xs text-muted-foreground">{page.navigationPath}{page.navigationLevel ? ` · Level ${page.navigationLevel}` : ''}</span>}
                  {!page.navigationId && !isHome && <span className="text-xs text-muted-foreground">Page document not currently linked to navigation</span>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <a href={editorHref} className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:opacity-90">Edit page</a>
                {page.status === 'published' && <a href={page.slug} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium hover:bg-muted">View <ExternalLink size={13} /></a>}
              </div>
            </article>
          })}
        </div>
      ) : <div className="grid min-h-48 place-items-center p-6 text-center">
        <div className="grid max-w-md gap-2">
          <strong className="text-sm">No pages match this search.</strong>
          <span className="text-xs text-muted-foreground">Clear the search or create an internal Page item from Site Navigation. Its Page Builder document will be added automatically.</span>
        </div>
      </div>}
    </AdminDataContainer>
  </div>
}
