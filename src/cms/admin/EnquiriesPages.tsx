'use client'

import { useCallback, useEffect, useState } from 'react'
import { Inbox, RefreshCw, Users } from 'lucide-react'
import type { AdminPageProps } from '@cms-kit/core/plugin'

type InquiryStatus = 'new' | 'in-progress' | 'closed'
type Inquiry = { id: number; name: string; company: string; email: string; phone: string; interest: string; message: string; status: InquiryStatus; createdAt: string }
type Subscriber = { email: string; subscribedAt: string }

export function EnquiriesPage({ role }: AdminPageProps) {
  const [items, setItems] = useState<Inquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState<number | null>(null)
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { const response = await fetch('/api/cms/admin/inquiries', { cache: 'no-store' }); const data = await response.json(); if (!response.ok) throw new Error(data.message || data.error || 'Unable to load enquiries.'); setItems(data.inquiries || []) }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load enquiries.') } finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  async function changeStatus(id: number, status: InquiryStatus) {
    setSaving(id); setError('')
    try { const response = await fetch('/api/cms/admin/inquiries', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) }); const data = await response.json(); if (!response.ok) throw new Error(data.message || data.error || 'Unable to update enquiry.'); setItems((current) => current.map((item) => item.id === id ? { ...item, status } : item)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to update enquiry.') } finally { setSaving(null) }
  }
  return <div className="mx-auto grid w-full max-w-6xl gap-4 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Website enquiries</h2><p className="mt-1 text-sm text-muted-foreground">Enquiries submitted through the People Pulse Global website.</p></div><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"><RefreshCw size={15}/> Refresh</button></div>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">{error}</p>}
    {loading ? <p className="text-sm text-muted-foreground">Loading enquiries…</p> : items.length === 0 ? <div className="rounded-xl border border-dashed border-border p-10 text-center"><Inbox className="mx-auto mb-3 text-muted-foreground" size={30}/><strong>No enquiries yet</strong><p className="mt-1 text-sm text-muted-foreground">New website enquiries will appear here.</p></div> : <div className="grid gap-3">{items.map((item) => <article key={item.id} className="grid gap-3 rounded-xl border border-border bg-card p-4 md:grid-cols-[1fr_auto]">
      <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{item.name}</h3><span className="rounded-full bg-muted px-2 py-1 text-xs">{item.interest}</span><span className="text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</span></div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm"><a className="underline" href={`mailto:${item.email}`}>{item.email}</a>{item.phone && <a className="underline" href={`tel:${item.phone}`}>{item.phone}</a>}{item.company && <span className="text-muted-foreground">{item.company}</span>}</div><p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{item.message}</p></div>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">Status<select disabled={role === 'analyst' || saving === item.id} value={item.status} onChange={(event) => void changeStatus(item.id, event.target.value as InquiryStatus)} className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"><option value="new">New</option><option value="in-progress">In progress</option><option value="closed">Closed</option></select></label>
    </article>)}</div>}
  </div>
}


export function SubscribersPage(_props: AdminPageProps) {
  const [items, setItems] = useState<Subscriber[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { const response = await fetch('/api/cms/admin/subscribers', { cache: 'no-store' }); const data = await response.json(); if (!response.ok) throw new Error(data.message || data.error || 'Unable to load subscribers.'); setItems(data.subscribers || []) }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load subscribers.') } finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  return <div className="mx-auto grid w-full max-w-6xl gap-4 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Newsletter subscribers</h2><p className="mt-1 text-sm text-muted-foreground">Email addresses submitted through the website subscription form.</p></div><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"><RefreshCw size={15}/> Refresh</button></div>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">{error}</p>}
    {loading ? <p className="text-sm text-muted-foreground">Loading subscribers…</p> : items.length === 0 ? <div className="rounded-xl border border-dashed border-border p-10 text-center"><Users className="mx-auto mb-3 text-muted-foreground" size={30}/><strong>No subscribers yet</strong><p className="mt-1 text-sm text-muted-foreground">New subscriptions will appear here.</p></div> : <div className="overflow-hidden rounded-xl border border-border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="px-4 py-3 font-medium">Email address</th><th className="px-4 py-3 font-medium">Subscribed</th></tr></thead><tbody>{items.map((item) => <tr key={item.email} className="border-t border-border"><td className="px-4 py-3"><a className="underline" href={`mailto:${item.email}`}>{item.email}</a></td><td className="px-4 py-3 text-muted-foreground">{new Date(item.subscribedAt).toLocaleString('en-GB')}</td></tr>)}</tbody></table></div>}
    <p className="text-xs text-muted-foreground">{items.length.toLocaleString('en-GB')} subscriber{items.length === 1 ? '' : 's'} shown (maximum 10,000).</p>
  </div>
}

