import 'server-only'
import { sql } from 'drizzle-orm'
import { z } from 'zod'
import { route, type CmsPlugin } from '@cms-kit/core/plugin'
import { EnquiriesPage, SubscribersPage } from './admin/EnquiriesPages'
import { ppgInquiriesMigrations } from './ppg-inquiries-migrations'
import { db } from '@cms-kit/core/server/db'
import { requireAdmin } from '@cms-kit/core/server/guard'
import { NextResponse } from 'next/server'

type InquiryStatus = 'new' | 'in-progress' | 'closed'
const statuses = ['new', 'in-progress', 'closed'] as const
const inquiryInput = z.object({ name: z.string().trim().min(2).max(120), company: z.string().trim().max(160).default(''), email: z.email().max(254), phone: z.string().trim().max(50).default(''), interest: z.string().trim().min(2).max(160), message: z.string().trim().min(10).max(5000), website: z.string().max(200).optional().default('') })
const unavailable = () => NextResponse.json({ message: 'The enquiries database is not configured.' }, { status: 503 })

async function createInquiry(request: Request) {
  const origin = request.headers.get('origin')
  if (origin) { try { if (new URL(origin).origin !== new URL(request.url).origin) return NextResponse.json({ message: 'Cross-origin submissions are not accepted.' }, { status: 403 }) } catch { return NextResponse.json({ message: 'Invalid request origin.' }, { status: 403 }) } }
  const body = inquiryInput.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ message: 'Please complete the required enquiry fields.' }, { status: 400 })
  if (body.data.website.trim()) return NextResponse.json({ message: 'Unable to accept this submission.' }, { status: 400 })
  if (!db) return unavailable()
  const result = await db.execute(sql`INSERT INTO ppg_inquiries (name, company, email, phone, interest, message) VALUES (${body.data.name}, ${body.data.company}, ${body.data.email.toLowerCase()}, ${body.data.phone}, ${body.data.interest}, ${body.data.message}) RETURNING id` )
  const id = Number((result.rows[0] as { id: number | string }).id)
  return NextResponse.json({ message: 'Thank you. Your enquiry has been sent to People Pulse Global.', id }, { status: 201 })
}
async function listInquiries() {
  const { denied } = await requireAdmin('admin', 'editor', 'analyst')
  if (denied) return denied
  if (!db) return unavailable()
  const result = await db.execute(sql`SELECT id, name, company, email, phone, interest, message, status, created_at FROM ppg_inquiries ORDER BY created_at DESC LIMIT 1000`)
  const inquiries = (result.rows as Array<Record<string, unknown>>).map((row) => ({ id: Number(row.id), name: String(row.name || ''), company: String(row.company || ''), email: String(row.email || ''), phone: String(row.phone || ''), interest: String(row.interest || ''), message: String(row.message || ''), status: row.status as InquiryStatus, createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at || '') }))
  return NextResponse.json({ inquiries })
}
async function updateInquiry(request: Request) {
  const { denied } = await requireAdmin('admin', 'editor')
  if (denied) return denied
  if (!db) return unavailable()
  const parsed = z.object({ id: z.number().int().positive(), status: z.enum(statuses) }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ message: 'Invalid inquiry update.' }, { status: 400 })
  const result = await db.execute(sql`UPDATE ppg_inquiries SET status = ${parsed.data.status}, updated_at = now() WHERE id = ${parsed.data.id} RETURNING id`)
  if (!result.rows.length) return NextResponse.json({ message: 'Enquiry not found.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}

async function listSubscribers() {
  const { denied } = await requireAdmin('admin', 'editor', 'analyst')
  if (denied) return denied
  if (!db) return unavailable()
  const result = await db.execute(sql`SELECT email, subscribed_at FROM ppg_subscribers ORDER BY subscribed_at DESC LIMIT 10000`)
  const subscribers = (result.rows as Array<{ email: string; subscribed_at: Date | string }>).map((row) => ({ email: row.email, subscribedAt: row.subscribed_at instanceof Date ? row.subscribed_at.toISOString() : String(row.subscribed_at || '') }))
  return NextResponse.json({ subscribers })
}

export function ppgInquiriesPlugin(): CmsPlugin {
  return {
    id: 'ppg-inquiries', name: 'PPG Enquiries', version: '1.0.0', dependsOn: ['core'],
    migrations: ppgInquiriesMigrations,
    requiredColumns: { ppg_inquiries: ['id','name','email','interest','message','status','created_at'], ppg_subscribers: ['id','email','subscribed_at'] },
    api: [
      route('inquiries', { POST: createInquiry }),
      route('admin/inquiries', { GET: listInquiries, PATCH: updateInquiry }),
      route('admin/subscribers', { GET: listSubscribers }),
    ],
    admin: { pages: [{ path: 'inquiries', title: 'Enquiries', component: EnquiriesPage, roles: ['admin','editor','analyst'] }, { path: 'subscribers', title: 'Subscribers', component: SubscribersPage, roles: ['admin','editor','analyst'] }], nav: [{ kind: 'link', key: 'ppg-inquiries', section: 'Communication', label: 'Enquiries', icon: 'inbox', href: 'inquiries' }, { kind: 'link', key: 'ppg-subscribers', section: 'Communication', label: 'Subscribers', icon: 'users', href: 'subscribers' }] },
  }
}
