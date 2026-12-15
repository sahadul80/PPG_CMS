import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { sql, eq } from 'drizzle-orm'
import { db } from '@cms-kit/core/server/db'
import { mediaBlobs, mediaItems } from '@cms-kit/core/server/schema'
import { getActiveCmsSiteId } from '@cms-kit/core/server/activeSite'
import { ensureCmsSchema } from '@cms-kit/core/server/ensureSchema'
import { requestIp } from '@cms-kit/core/server/security'
import { enforcePublicRequestLimits } from '@cms-kit/core/server/publicRateLimit'
import { isSameOriginFormRequest } from '@cms-kit/core/server/publicRequest'
import { readCmsDocument } from '@cms-kit/core/server/document-store'
import { DEFAULT_JOB_APPLICATION_FORM, normalizeJobApplicationFormConfig, type JobApplicationFormConfig } from '../jobApplicationForm.js'
import { MYSQL_MEDIA_STORAGE, sanitizeFileName } from '@cms-kit/core/server/storage'
import { hasPdfSignature, MAX_RESUME_BYTES, safeResumeFileName } from '../jobApplicationValidation.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const noStore = { 'Cache-Control': 'no-store, max-age=0', 'X-Content-Type-Options': 'nosniff' }



export async function POST(request: Request) {
  if (!isSameOriginFormRequest(request)) return NextResponse.json({ error: 'Cross-origin uploads are not accepted.' }, { status: 403, headers: noStore })
  const declaredLength = Number(request.headers.get('content-length') || 0)
  if (declaredLength > MAX_RESUME_BYTES + 64 * 1024) return NextResponse.json({ error: 'Resume must be 4 MB or smaller.' }, { status: 413, headers: noStore })
  if (!db) return NextResponse.json({ error: 'Resume uploads are unavailable because the database is not configured.' }, { status: 503, headers: noStore })

  try {
    await ensureCmsSchema()
    const savedForm = await readCmsDocument<JobApplicationFormConfig>('job-application-form.json')
    const formConfig = normalizeJobApplicationFormConfig(savedForm || DEFAULT_JOB_APPLICATION_FORM)
    if (!formConfig.fields.some((field) => field.type === 'resume')) {
      return NextResponse.json({ error: 'Resume uploads are not enabled on the current application form.' }, { status: 409, headers: noStore })
    }
    const clientIp = requestIp(request)
    const rate = await enforcePublicRequestLimits({
      request, scope: 'job-resume-upload', subject: clientIp,
      subjectLimit: 100, subjectWindowSeconds: 3600,
      ipLimit: 5, ipWindowSeconds: 900, globalLimit: 200, globalWindowSeconds: 3600,
    })
    if (!rate.allowed) return NextResponse.json({ error: 'Upload limit reached. Please try again later.' }, { status: 429, headers: { ...noStore, 'Retry-After': String(rate.retryAfter) } })

    const form = await request.formData()
    const file = form.get('resume')
    const honeypot = form.get('website')
    if (typeof honeypot === 'string' && honeypot.trim()) return NextResponse.json({ error: 'Invalid upload.' }, { status: 400, headers: noStore })
    if (!(file instanceof File)) return NextResponse.json({ error: 'Choose a PDF resume to upload.' }, { status: 400, headers: noStore })
    if (!file.size) return NextResponse.json({ error: 'The selected file is empty.' }, { status: 400, headers: noStore })
    if (file.size > MAX_RESUME_BYTES) return NextResponse.json({ error: 'Resume must be 4 MB or smaller.' }, { status: 413, headers: noStore })
    if (file.type !== 'application/pdf' || !/\.pdf$/i.test(file.name)) return NextResponse.json({ error: 'Only PDF resumes are accepted.' }, { status: 415, headers: noStore })

    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!hasPdfSignature(bytes)) return NextResponse.json({ error: 'The file is not a valid PDF document.' }, { status: 415, headers: noStore })

    const safeName = safeResumeFileName(file.name)
    const objectKey = `media/job-resumes/${new Date().getUTCFullYear()}/${String(new Date().getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}-${sanitizeFileName(safeName).replace(/\.pdf$/i, '')}.pdf`
    const siteId = await getActiveCmsSiteId()

    let mediaId: number | null = null
    try {
      const [media] = await db.insert(mediaItems).values({
        siteId,
        src: objectKey,
        storageKey: objectKey,
        storageBucket: MYSQL_MEDIA_STORAGE,
        contentType: 'application/pdf',
        sizeBytes: file.size,
        isPublic: false,
        status: 'ready',
        uploadedBy: 'job-applicant',
        altEn: `Applicant resume: ${safeName}`,
        altBn: 'Applicant resume',
        kind: 'document',
      }).$returningId()
      mediaId = media.id
      await db.insert(mediaBlobs).values({ mediaId: media.id, blobData: Buffer.from(bytes), sha256: createHash('sha256').update(bytes).digest('hex') })

      const resumeToken = randomBytes(32).toString('base64url')
      const tokenHash = createHash('sha256').update(resumeToken).digest('hex')
      await db.execute(sql`
        INSERT INTO job_resume_uploads (token_hash, media_id, expires_at)
        VALUES (${tokenHash}, ${media.id}, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 30 MINUTE))
      `)
      await db.update(mediaItems).set({ src: `/api/media/${media.id}`, updatedAt: new Date() }).where(eq(mediaItems.id, media.id))
      return NextResponse.json({ ok: true, resumeToken, fileName: safeName, sizeBytes: file.size, expiresInMinutes: 30 }, { status: 201, headers: noStore })
    } catch (error) {
      if (mediaId !== null) {
        try { await db.delete(mediaItems).where(eq(mediaItems.id, mediaId)) } catch (cleanupError) { console.error('Failed to clean up incomplete resume media record', cleanupError) }
      }
      throw error
    }
  } catch (error) {
    console.error('Applicant resume upload failed', error)
    return NextResponse.json({ error: 'Unable to upload the resume. Please retry or contact People Pulse Global.' }, { status: 503, headers: noStore })
  }
}
