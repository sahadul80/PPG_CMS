'use client'


import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { CheckSquare, CirclePlus, Eye, EyeOff, FileText, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@cms-kit/core/ui/button'
import { deleteContent, deleteContentItems, hideContentItems, listContent, setContentVisibility } from '../client.js'
import { COMPONENTS, PPG_CONTENT_COMPONENTS, FIXED_CONTENT_PARENT, getDefaultContentParent, type ContentComponent, type ContentRecord } from '@cms-kit/core/content/components'
import { buildContentRoute } from '@cms-kit/core/content/routes'
import { AdminErrorState, PageLoading, SectionToolbar, useAdminFetch } from '@cms-kit/core/admin/AdminCommon'
import { ContentEditor } from './ContentEditor.js'
import { AdminDataContainer, AdminTable, AdminWorkspaceGrid, type AdminTableColumn } from '@cms-kit/core/admin/cms/index'
import { Select } from '@cms-kit/core/ui/select'
import SitePagesWorkspace from './SitePagesWorkspace.js'

const MANAGED: ContentComponent[] = PPG_CONTENT_COMPONENTS
const DEFAULT_COMPONENT: ContentComponent = 'service'

const FOOTNOTE_CLASS = 'site-content-table-footnote flex items-start gap-1.5 border-t border-border px-3 py-2 text-[0.8125rem] leading-snug text-muted-foreground'

export default function SiteContentPage() {
  const params = useSearchParams()
  const requestedComponent = params.get('component') as ContentComponent | null
  const requestedPage = params.get('page') || undefined
  const requestedView = params.get('view') === 'pages'
  const initialComponent = requestedComponent && MANAGED.includes(requestedComponent) ? requestedComponent : DEFAULT_COMPONENT
  const [showPages, setShowPages] = useState(() => params.get('view') === 'pages')
  const [component, setComponent] = useState<ContentComponent>(initialComponent)
  useEffect(() => {
    if (requestedComponent && MANAGED.includes(requestedComponent)) setComponent(requestedComponent)
  }, [requestedComponent])
  useEffect(() => { setShowPages(requestedView) }, [requestedView])
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search)
  const { data, setData, loading, error, reload } = useAdminFetch<ContentRecord[]>(() => listContent(component), [component])
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set())
  const [editorDirty, setEditorDirty] = useState(false)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [rowBusyId, setRowBusyId] = useState<number | null>(null)

  const contentPage = FIXED_CONTENT_PARENT[component] || requestedPage
  const items = useMemo(() => (data ?? []).filter((r) => {
    const assignedToPage = !contentPage || String(FIXED_CONTENT_PARENT[r.component] || r.values.routeParent || getDefaultContentParent(r.component)) === contentPage
    const matchesSearch = !deferred.trim() || `${r.slug} ${r.values.title_en} ${r.values.title_bn}`.toLowerCase().includes(deferred.trim().toLowerCase())
    return assignedToPage && matchesSearch
  }), [data, deferred, contentPage])

  const activeSelectedId = useMemo(() => {
    if (selectedId === 'new') return 'new'
    if (selectedId !== null && items.some((item) => item.id === selectedId)) return selectedId
    return null
  }, [items, selectedId])
  const selected = typeof activeSelectedId === 'number' ? data?.find((r) => r.id === activeSelectedId) ?? null : null
  const visibleIds = useMemo(() => items.map((item) => item.id), [items])
  const selectedVisibleIds = useMemo(() => visibleIds.filter((id) => selectedIds.has(id)), [visibleIds, selectedIds])

  function confirmDiscardEditor() {
    if (!editorDirty) return true
    return window.confirm('You have unsaved content changes. Discard them and continue?')
  }

  function selectRecord(id: number | 'new') {
    if (activeSelectedId === id) return
    if (!confirmDiscardEditor()) return
    setEditorDirty(false)
    setSelectedId(id)
  }

  function changeComponent(next: ContentComponent) {
    if (next === component || !confirmDiscardEditor()) return
    setEditorDirty(false)
    setSelectedId(null)
    setComponent(next)
  }

  function upsert(record: ContentRecord) {
    setData((cur) => {
      const list = cur ?? []
      return list.some((r) => r.id === record.id) ? list.map((r) => (r.id === record.id ? record : r)) : [record, ...list]
    })
    setSelectedId(record.id)
  }

  function changeVisibility(record: ContentRecord) {
    setRowBusyId(record.id)
    const nextStatus = record.status === 'hidden' ? 'published' : 'hidden'
    return setContentVisibility(record.id, nextStatus, record.updatedAt)
      .then((updated) => {
        setData((current) => (current ?? []).map((item) => item.id === updated.id ? updated : item))
        toast.success(updated.status === 'published' ? 'Content is visible on the site.' : 'Content hidden from the site.')
      })
      .catch(async (cause: unknown) => { await reload().catch(() => undefined); toast.error(cause instanceof Error ? cause.message : 'Unable to change content visibility.') })
      .finally(() => setRowBusyId(null))
  }

  function removeOne(record: ContentRecord) {
    const dependencyWarning = record.component === 'job' ? '\n\nAssociated job applications may also be removed.' : ''
    const editorWarning = activeSelectedId === record.id && editorDirty ? '\n\nUnsaved editor changes will also be discarded.' : ''
    if (!window.confirm(`Permanently delete “${record.values.title_en || record.slug}”? This cannot be undone.${dependencyWarning}${editorWarning}`)) return Promise.resolve()
    setRowBusyId(record.id)
    return deleteContent(record.id, record.updatedAt)
      .then(() => {
        setData((current) => (current ?? []).filter((item) => item.id !== record.id))
        setSelectedIds((current) => { const next = new Set(current); next.delete(record.id); return next })
        if (activeSelectedId === record.id) { setSelectedId(null); setEditorDirty(false) }
        toast.success('Content deleted permanently.')
      })
      .catch(async (cause: unknown) => { await reload().catch(() => undefined); toast.error(cause instanceof Error ? cause.message : 'Unable to delete content.') })
      .finally(() => setRowBusyId(null))
  }

  async function hideSelected() {
    const ids = selectedVisibleIds
    if (!ids.length) return
    const affectsDirtyEditor = typeof activeSelectedId === 'number' && ids.includes(activeSelectedId) && editorDirty
    if (affectsDirtyEditor && !window.confirm('The selected records include the content currently being edited. Hiding it will discard your unsaved changes. Continue?')) return
    setBulkBusy(true)
    try {
      const result = await hideContentItems(ids)
      if (affectsDirtyEditor) { setEditorDirty(false); setSelectedId(null) }
      const changed = new Map(result.items.map((item) => [item.id, item]))
      setData((current) => (current ?? []).map((item) => changed.get(item.id) ?? item))
      setSelectedIds((current) => { const next = new Set(current); ids.forEach((id) => next.delete(id)); return next })
      toast.success(`${result.affected} ${result.affected === 1 ? 'item' : 'items'} hidden.`)
    } catch (cause: unknown) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to hide the selected items.')
    } finally {
      setBulkBusy(false)
    }
  }

  async function deleteSelected() {
    const records = items.filter((item) => selectedIds.has(item.id))
    const ids = records.map((item) => item.id)
    if (!ids.length) return
    const includesJobs = records.some((item) => item.component === 'job')
    const warning = includesJobs ? '\n\nSelected job records may have associated applications that will also be removed.' : ''
    const editorWarning = typeof activeSelectedId === 'number' && ids.includes(activeSelectedId) && editorDirty ? '\n\nUnsaved editor changes will also be discarded.' : ''
    if (!window.confirm(`Permanently delete ${ids.length} selected ${ids.length === 1 ? 'item' : 'items'}? This cannot be undone.${warning}${editorWarning}`)) return
    setBulkBusy(true)
    try {
      const result = await deleteContentItems(ids)
      const deleted = new Set(result.ids)
      setData((current) => (current ?? []).filter((item) => !deleted.has(item.id)))
      setSelectedIds((current) => { const next = new Set(current); result.ids.forEach((id) => next.delete(id)); return next })
      if (typeof activeSelectedId === 'number' && deleted.has(activeSelectedId)) { setSelectedId(null); setEditorDirty(false) }
      toast.success(`${result.affected} ${result.affected === 1 ? 'item' : 'items'} deleted.`)
    } catch (cause: unknown) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to delete the selected items.')
    } finally {
      setBulkBusy(false)
    }
  }

  return <div className="admin-page-stack min-w-0">
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-muted/25 p-3">
      <div className="grid min-w-0 gap-1">
        <strong className="text-sm">Structured site content</strong>
        <p className="admin-small-note">Manage services and child services, job vacancies, projects, news, team members, notices, reports and other registered content types. Use “Publish under page” to attach a record to any existing navigation page, including a nested service or submenu page. Page Builder sections can reuse a collection of any one content type.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={showPages ? 'default' : 'outline'} onClick={() => setShowPages((current) => !current)}><FileText size={14} />{showPages ? 'Structured content' : 'Pages & Home'}</Button>
        <a className="text-sm underline underline-offset-4" href="/admin/navigation">Site Navigation</a>
        <a className="text-sm underline underline-offset-4" href="/admin/page-builder">Page Builder</a>
      </div>
    </div>
    {showPages ? <SitePagesWorkspace /> : loading && !data ? <PageLoading rows={3} /> : error ? <AdminErrorState message={error} onRetry={() => void reload()} /> : (
      <AdminWorkspaceGrid
        layout="split"
        columns="minmax(0, 1.2fr) minmax(0, 1fr)"
        // Table first, editor second. Below 1024px the two panels stack in one column
        // (!important is needed because `columns` may be applied as an inline style).
        className="site-content-workspace min-w-0 max-[1024px]:grid-cols-1! [&>.site-content-editor-panel]:order-2 [&>.site-content-table-panel]:order-1"
        ariaLabel="Site content editor and record list"
      >
        <section className="site-content-editor-panel min-w-0">
          <AdminDataContainer
            label={`${COMPONENTS[component].plural} management`}
            bodyScroll="auto"
            headerContent={
            <SectionToolbar
              title={`${COMPONENTS[component].label} editor`}
              actions={<Button size="sm" onClick={() => selectRecord('new')}><CirclePlus size={15} /> Add {COMPONENTS[component].label.toLowerCase()}</Button>}
            />}
            footer={<div className={FOOTNOTE_CLASS}><CheckSquare size={13} className="mt-0.5 shrink-0" /><span>Press <strong>ADD</strong> to create a new record.</span></div>}
          >
            {selectedId === 'new' ? <ContentEditor key={`new-${component}-${contentPage || ''}`} component={component} record={null} defaultRouteParent={contentPage} onSaved={upsert} onDeleted={() => { setEditorDirty(false); setSelectedId(null) }} onClose={() => { setEditorDirty(false); setSelectedId(null) }} onDirtyChange={setEditorDirty} startReadOnly />
            : selected ? <ContentEditor key={selected.id} component={component} record={selected} onSaved={upsert} onDeleted={(id) => { setData((cur) => (cur ?? []).filter((r) => r.id !== id)); setEditorDirty(false); setSelectedId(null) }} onClose={() => { setEditorDirty(false); setSelectedId(null) }} onDirtyChange={setEditorDirty} startReadOnly />
            : <div className="site-content-editor-empty grid min-h-45 place-content-center gap-1.5 p-6 text-center [&_strong]:text-sm [&_span]:max-w-85 [&_span]:text-xs [&_span]:leading-normal [&_span]:text-muted-foreground"><strong>Content editor</strong><span>Select a row title to edit its content.</span></div>}
          </AdminDataContainer>
        </section>
        <section className="site-content-table-panel min-w-0">
          <AdminDataContainer
            label={`${COMPONENTS[component].plural} management`}
            bodyScroll="auto"
            headerContent={
            <SectionToolbar
              title="Site Content"
              search={search} onSearch={setSearch} searchPlaceholder="Search by title or slug…"
              actions={<>
                <Button size="sm" variant="outline" onClick={() => void hideSelected()} disabled={bulkBusy || selectedVisibleIds.length === 0} title="Hide the selected records">
                  <EyeOff size={14} /><span>{bulkBusy ? 'Hiding…' : `Hide ${selectedVisibleIds.length > 0 ? ` (${selectedVisibleIds.length})` : ''}`}</span>
                </Button>
                <Button size="sm" variant="destructive" onClick={() => void deleteSelected()} disabled={bulkBusy || selectedVisibleIds.length === 0} title="Permanently delete the selected records">
                  <Trash2 size={14} /><span>{bulkBusy ? 'Deleting…' : `Delete ${selectedVisibleIds.length > 0 ? ` (${selectedVisibleIds.length})` : ''}`}</span>
                </Button>
              </>}
              filters={<Select className="admin-filter-select w-full sm:w-auto" value={component} onChange={(e) => changeComponent(e.target.value as ContentComponent)} aria-label="Content component"> {MANAGED.map((c) => <option key={c} value={c}>{COMPONENTS[c].plural}</option>)}</Select>}
            />}
            footer={<div className={FOOTNOTE_CLASS}><CheckSquare size={13} className="mt-0.5 shrink-0" /><span>The header checkbox selects all records in the current filtered view.</span></div>}
          >
          <AdminTable
            rows={items}
            columns={[
              {
                key: 'title', label: 'Content title', accessor: (record) => record.values.title_en || record.values.title_bn || record.slug,
                render: (record) => {
                  const parent = FIXED_CONTENT_PARENT[record.component] || record.values.routeParent || getDefaultContentParent(record.component)
                  const route = buildContentRoute(parent, record.slug)
                  const isActive = activeSelectedId === record.id
                  const label = record.values.title_en || record.values.title_bn || record.slug
                  return (
                    <div className="flex min-w-0 flex-col items-start gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant={isActive ? 'default' : 'outline'}
                        aria-pressed={isActive}
                        aria-current={isActive ? 'true' : undefined}
                        className="h-auto max-w-full justify-start whitespace-normal py-1.5 text-left [overflow-wrap:anywhere]"
                        onClick={() => selectRecord(record.id)}
                      >
                        {label}
                      </Button>
                      <a
                        className="site-content-title-button max-w-full text-sm font-semibold leading-normal text-primary [overflow-wrap:anywhere] hover:text-primary hover:underline hover:underline-offset-4 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        href={route}
                        title={route}
                      >
                        <code className="cms-list-route">{route}</code>
                      </a>
                    </div>
                  )
                },
              },
              {
                key: 'visibility', label: 'Visibility', accessor: (record) => record.status,
                render: (record) => <span className={`settings-status-badge min-h-5.5 [padding:2px_8px] [font-size:0.75rem] [font-weight:600] [&.is-active]:[color:var(--success)] [&.is-active]:[border-color:color-mix(in_srgb,var(--success)_35%,var(--border))] [&.is-active]:[background:var(--success-soft)] [&.is-disabled]:[color:var(--muted-foreground)] [&.is-disabled]:[border-color:var(--border)] [&.is-disabled]:[background:var(--muted)] ${record.status === 'published' ? 'is-active' : 'is-disabled'}`}>{record.status === 'hidden' ? 'Hidden' : record.status === 'draft' ? 'Draft' : 'Published'}</span>,
              },
              {
                key: 'actions', label: 'Actions', sortable: false, exportable: false, className: 'site-content-row-actions',
                render: (record) => {
                  const hidden = record.status === 'hidden'
                  const title = record.values.title_en || record.values.title_bn || record.slug
                  const busy = bulkBusy || rowBusyId === record.id
                  return <div className="site-content-row-actions__group flex flex-wrap items-center gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => void changeVisibility(record)} disabled={busy || (activeSelectedId === record.id && editorDirty)} aria-label={`${hidden ? 'Publish' : 'Hide'} ${title}`} title={hidden ? 'Publish this content' : 'Hide this content'}>{hidden ? <Eye size={14} /> : <EyeOff size={14} />}</Button>
                    <Button size="sm" variant="outline" className="site-content-danger-button ![color:var(--error,_#c2413b)] ![border-color:color-mix(in_srgb,_var(--error,_#c2413b)_35%,_var(--border,_#dfe3ea))] [&:hover:not(:disabled)]:![background:color-mix(in_srgb,_var(--error,_#c2413b)_8%,_var(--card,_#fff))]" onClick={() => void removeOne(record)} disabled={busy} aria-label={`Delete ${title}`} title="Delete permanently"><Trash2 size={14} /></Button>
                  </div>
                },
              },
            ] as AdminTableColumn<ContentRecord>[]}
            getRowId={(record) => record.id}
            caption={`${COMPONENTS[component].plural} management`}
            emptyMessage={`No ${COMPONENTS[component].plural.toLowerCase()} found.`}
            sortable
            selectable
            selectedIds={[...selectedIds].map(String)}
            onSelectionChange={(ids) => setSelectedIds(new Set(ids.map(Number).filter(Number.isFinite)))}
            // Highlight the row that is open in the editor: tinted background plus a left accent bar.
            tableClassName="site-content-table [&_tr.is-active>td]:bg-primary/10 [&_tr.is-active>td:first-child]:shadow-[inset_3px_0_0_var(--primary)]"
            rowClassName={(record) => (activeSelectedId === record.id ? 'is-active' : '')}
          />
        </AdminDataContainer>
        </section>
      </AdminWorkspaceGrid>
    )}
  </div>
}