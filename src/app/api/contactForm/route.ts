import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@cms-kit/core/server/db'
import { isSameOriginFormRequest, publicFormRateLimit, readBoundedJson } from '@/app/lib/publicFormSecurity'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const noStore = { 'Cache-Control': 'no-store, max-age=0', 'X-Content-Type-Options': 'nosniff' }

const contactSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().max(60).optional().default(''),
  email: z.email().max(254),
  reason: z.string().trim().min(1).max(160),
  countryCode: z.string().trim().max(8).optional().default(''),
  phoneNumber: z.string().trim().max(32).optional().default(''),
  communicationMedium: z.string().trim().max(40).optional().default('Not specified'),
  company: z.string().trim().max(160).optional().default(''),
  message: z.string().trim().max(5000).optional().default(''),
  website: z.string().max(200).optional().default(''),
}).strict()

export async function POST(request: Request) {
  if (!isSameOriginFormRequest(request)) return NextResponse.json({ message: 'Cross-origin submissions are not accepted.' }, { status: 403, headers: noStore })
  const parsedBody = await readBoundedJson(request, 12 * 1024)
  if (!parsedBody.ok) return NextResponse.json({ message: parsedBody.message }, { status: parsedBody.status, headers: noStore })
  const parsed = contactSchema.safeParse(parsedBody.data)
  if (!parsed.success) return NextResponse.json({ message: 'Please check the required fields and try again.', fields: parsed.error.flatten().fieldErrors }, { status: 400, headers: noStore })
  const body = parsed.data
  if (body.website.trim()) return NextResponse.json({ message: 'Unable to accept this submission.' }, { status: 400, headers: noStore })

  try {
    const limit = await publicFormRateLimit(request, 'contact-form', body.email.toLowerCase(), {
      subjectLimit: 4, subjectWindowSeconds: 3600, ipLimit: 12, ipWindowSeconds: 900, globalLimit: 300, globalWindowSeconds: 3600,
    })
    if (!limit.allowed) return NextResponse.json({ message: 'Too many enquiries were submitted. Please try again later.' }, { status: 429, headers: { ...noStore, 'Retry-After': String(limit.retryAfter) } })
    if (!db) return NextResponse.json({ message: 'The enquiries service is not configured.' }, { status: 503, headers: noStore })

    const name = `${body.firstName} ${body.lastName}`.trim().slice(0, 120)
    const email = body.email.trim().toLowerCase()
    const phone = `${body.countryCode} ${body.phoneNumber}`.trim().slice(0, 50)
    const details = `Preferred communication: ${body.communicationMedium}\n${body.message}`.trim()
    const result = await db.execute(sql`INSERT INTO ppg_inquiries (name, company, email, phone, interest, message) VALUES (${name}, ${body.company}, ${email}, ${phone}, ${body.reason}, ${details || 'Website contact form submission'})`)
    return NextResponse.json({ message: 'Data submitted successfully', id: Number(result.insertId || 0) }, { status: 201, headers: noStore })
  } catch (error) {
    console.error('Contact form submission failed:', error)
    return NextResponse.json({ message: 'Unable to save your enquiry.' }, { status: 503, headers: noStore })
  }
}
