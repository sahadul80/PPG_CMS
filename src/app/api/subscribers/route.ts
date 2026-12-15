import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { addSubscriber } from '@/app/lib/csvUtils'
import { isSameOriginFormRequest, publicFormRateLimit, readBoundedJson } from '@/app/lib/publicFormSecurity'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const noStore = { 'Cache-Control': 'no-store, max-age=0', 'X-Content-Type-Options': 'nosniff' }
const subscriberSchema = z.object({ email: z.email().max(254), website: z.string().max(200).optional().default('') }).strict()

export async function POST(request: NextRequest) {
  if (!isSameOriginFormRequest(request)) return NextResponse.json({ message: 'Cross-origin submissions are not accepted.' }, { status: 403, headers: noStore })
  const parsedBody = await readBoundedJson(request, 2 * 1024)
  if (!parsedBody.ok) return NextResponse.json({ message: parsedBody.message }, { status: parsedBody.status, headers: noStore })
  const parsed = subscriberSchema.safeParse(parsedBody.data)
  if (!parsed.success) return NextResponse.json({ message: 'Please provide a valid email address.' }, { status: 400, headers: noStore })
  if (parsed.data.website.trim()) return NextResponse.json({ message: 'Unable to accept this submission.' }, { status: 400, headers: noStore })

  try {
    const limit = await publicFormRateLimit(request, 'newsletter-subscribe', parsed.data.email.toLowerCase(), {
      subjectLimit: 3, subjectWindowSeconds: 86400, ipLimit: 30, ipWindowSeconds: 3600, globalLimit: 1000, globalWindowSeconds: 3600,
    })
    if (!limit.allowed) return NextResponse.json({ message: 'Too many subscription attempts. Please try again later.' }, { status: 429, headers: { ...noStore, 'Retry-After': String(limit.retryAfter) } })
    const subscriber = await addSubscriber(parsed.data.email.trim().toLowerCase())
    return NextResponse.json({ message: 'Thank you for subscribing.', subscriber }, { status: 201, headers: noStore })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to save your subscription.'
    const status = message === 'Email is already registered' ? 409 : message.includes('not configured') ? 503 : 400
    return NextResponse.json({ message: status === 409 || status === 400 ? message : 'Unable to save your subscription.' }, { status, headers: noStore })
  }
}
