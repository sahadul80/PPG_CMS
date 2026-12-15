import type { ExternalValue, JsonObject } from '@cms-kit/core/types/json'
import { createHash } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { db, withDbRetry, withDbTransaction } from '@cms-kit/core/server/db'
import { ensureCmsSchema } from '@cms-kit/core/server/ensureSchema'
import { isApplicationDeadlineOpen } from './jobApplicationValidation.js'

type Row = JsonObject
export class JobError extends Error { constructor(message: string, public status = 400) { super(message) } }
const database = () => { if (!db) throw new JobError('DATABASE_URL is not configured', 503); return db }
const run = (q: ReturnType<typeof sql>) => withDbRetry(() => database().execute(q))
const iso = (v: ExternalValue) => (v instanceof Date ? v.toISOString() : String(v || ''))

export const APPLICATION_STATUSES = ['new', 'reviewing', 'shortlisted', 'rejected', 'hired'] as const

async function ensureJobsSchema() {
  if (!db) throw new JobError('DATABASE_URL is not configured.', 503)
  await ensureCmsSchema()
}

function asObject(value: ExternalValue): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : {}
}

function categoryValue(attributes: ExternalValue, language: 'en' | 'bn') {
  const value = asObject(attributes)
  const candidate = language === 'en'
    ? value.category_en || value.category || value.employmentType
    : value.category_bn || value.category_en || value.category || value.employmentType
  return String(candidate || (language === 'en' ? 'Uncategorized' : 'Uncategorized'))
}

export type VacancyWorkflowStage = 'new' | 'review' | 'interview' | 'processed'

function mapJobRow(r: Row) {
  const attributes = asObject(r.attributes)
  const deadline = String(attributes.deadline || '')
  const interviewStatus = String(r.interview_status || '')
  const workflowStage: VacancyWorkflowStage = interviewStatus === 'closed'
    ? 'processed'
    : interviewStatus === 'scheduled'
      ? 'interview'
      : isApplicationDeadlineOpen(deadline) ? 'new' : 'review'
  return {
    id: Number(r.id), slug: String(r.slug || ''), title: { en: String(r.title_en || ''), bn: String(r.title_bn || r.title_en || '') },
    category: { en: categoryValue(attributes, 'en'), bn: categoryValue(attributes, 'bn') },
    status: String(r.status || ''), postedAt: String(r.published_at || '').slice(0, 10), deadline,
    applications: Number(r.applications || 0), newApplications: Number(r.new_applications || 0),
    workflowStage,
    shortlistedCount: Number(r.shortlisted_count || 0),
    interview: r.interview_id ? {
      id: Number(r.interview_id), startsAt: iso(r.interview_starts_at as ExternalValue),
      endsAt: iso(r.interview_ends_at as ExternalValue), minutesPerApplicant: Number(r.minutes_per_applicant || 10),
      status: interviewStatus, shortlistedCount: Number(r.shortlisted_count || 0),
    } : null,
  }
}

function mapApplicationRow(r: Row) {
  return {
    id: Number(r.id), jobId: Number(r.job_id), jobTitle: String(r.job_title || ''), jobSlug: String(r.job_slug || ''),
    jobCategory: { en: String(r.job_category_en || 'Uncategorized'), bn: String(r.job_category_bn || 'Uncategorized') },
    name: String(r.name || ''), email: String(r.email || ''), phone: String(r.phone || ''), coverLetter: String(r.cover_letter || ''),
    resumeUrl: String(r.resume_url || ''), customFields: asObject(r.custom_fields), status: String(r.status || 'new'), createdAt: iso(r.created_at),
  }
}



/** Rate-limit public job uploads/submissions by a hash of the request IP, never raw IP. */
export async function enforcePublicJobRateLimit(action: 'resume-upload' | 'apply', subject: string, limit: number) {
  await ensureCmsSchema()
  const subjectHash = createHash('sha256').update(subject || 'unknown').digest('hex')
  const rateKey = `${action}:${subjectHash}`
  await run(sql`
    INSERT INTO job_public_rate_limits (rate_key, window_started_at, attempts)
    VALUES (${rateKey}, UTC_TIMESTAMP(3), 1)
    ON DUPLICATE KEY UPDATE
      attempts = IF(window_started_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 HOUR), 1, attempts + 1),
      window_started_at = IF(window_started_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 HOUR), UTC_TIMESTAMP(3), window_started_at)
  `)
  const result = await run(sql`SELECT attempts FROM job_public_rate_limits WHERE rate_key = ${rateKey} LIMIT 1`)
  return Number((result.rows[0] as Row | undefined)?.attempts ?? limit + 1) <= limit
}

export async function listJobSummaries() {
  await ensureJobsSchema()
  const rows = (await run(sql`
    SELECT i.id, i.slug, i.title_en, i.title_bn, i.status, i.published_at, i.attributes,
      (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = i.id) AS applications,
      (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = i.id AND a.status = 'new') AS new_applications,
      (SELECT vi.id FROM job_vacancy_interviews vi WHERE vi.job_id = i.id LIMIT 1) AS interview_id,
      (SELECT vi.status FROM job_vacancy_interviews vi WHERE vi.job_id = i.id LIMIT 1) AS interview_status,
      (SELECT vi.starts_at FROM job_vacancy_interviews vi WHERE vi.job_id = i.id LIMIT 1) AS interview_starts_at,
      (SELECT vi.ends_at FROM job_vacancy_interviews vi WHERE vi.job_id = i.id LIMIT 1) AS interview_ends_at,
      (SELECT vi.minutes_per_applicant FROM job_vacancy_interviews vi WHERE vi.job_id = i.id LIMIT 1) AS minutes_per_applicant,
      (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = i.id AND a.status = 'shortlisted') AS shortlisted_count
    FROM cms_content_items i WHERE i.component = 'job' ORDER BY i.published_at DESC, i.id DESC`)).rows as Row[]
  return rows.map(mapJobRow)
}

export async function listApplications(jobId?: number, status?: string) {
  await ensureJobsSchema()
  if (status && !(APPLICATION_STATUSES as readonly string[]).includes(status)) throw new JobError('Unsupported application status.')
  const where = jobId && status
    ? sql`WHERE a.job_id = ${jobId} AND a.status = ${status}`
    : jobId
      ? sql`WHERE a.job_id = ${jobId}`
      : status
        ? sql`WHERE a.status = ${status}`
        : sql``
  const rows = (await run(sql`
    SELECT a.*, i.title_en AS job_title, i.slug AS job_slug,
      COALESCE(NULLIF(i.attributes->>'category_en', ''), NULLIF(i.attributes->>'category', ''), NULLIF(i.attributes->>'employmentType', ''), 'Uncategorized') AS job_category_en,
      COALESCE(NULLIF(i.attributes->>'category_bn', ''), NULLIF(i.attributes->>'category_en', ''), NULLIF(i.attributes->>'category', ''), NULLIF(i.attributes->>'employmentType', ''), 'Uncategorized') AS job_category_bn
    FROM job_applications a JOIN cms_content_items i ON i.id = a.job_id
    ${where} ORDER BY a.created_at DESC LIMIT 2000`)).rows as Row[]
  return rows.map(mapApplicationRow)
}

/** New application notifications, with an exact total and the latest 2,000 applicant records. */
export async function listApplicantNotifications() {
  await ensureJobsSchema()
  const [countResult, rowsResult] = await Promise.all([
    run(sql`SELECT COUNT(*) AS total FROM job_applications WHERE status = 'new'`),
    run(sql`
      SELECT a.*, i.title_en AS job_title, i.slug AS job_slug,
        COALESCE(NULLIF(i.attributes->>'category_en', ''), NULLIF(i.attributes->>'category', ''), NULLIF(i.attributes->>'employmentType', ''), 'Uncategorized') AS job_category_en,
        COALESCE(NULLIF(i.attributes->>'category_bn', ''), NULLIF(i.attributes->>'category_en', ''), NULLIF(i.attributes->>'category', ''), NULLIF(i.attributes->>'employmentType', ''), 'Uncategorized') AS job_category_bn
      FROM job_applications a JOIN cms_content_items i ON i.id = a.job_id
      WHERE a.status = 'new' ORDER BY a.created_at DESC LIMIT 2000
    `),
  ])
  const items = (rowsResult.rows as Row[]).map(mapApplicationRow)
  return { total: Number((countResult.rows[0] as Row | undefined)?.total ?? 0), items }
}

export async function setApplicationStatus(id: number, status: typeof APPLICATION_STATUSES[number]) {
  if (!(APPLICATION_STATUSES as readonly string[]).includes(status)) throw new JobError('Unsupported status.')
  await ensureCmsSchema()
  return withDbTransaction(async (tx) => {
    const current = (await tx(sql`
      SELECT a.id, a.status AS previous_status, a.status_changed_at AS previous_status_changed_at,
        a.name, a.email, a.job_id, i.title_en AS job_title, i.attributes
      FROM job_applications a
      JOIN cms_content_items i ON i.id = a.job_id
      WHERE a.id = ${id} AND i.component = 'job'
      LIMIT 1 FOR UPDATE
    `)).rows[0] as Row | undefined
    if (!current) throw new JobError('Application not found.', 404)
    const interview = (await tx(sql`SELECT status FROM job_vacancy_interviews WHERE job_id = ${Number(current.job_id)} LIMIT 1 FOR UPDATE`)).rows[0] as Row | undefined
    const interviewStatus = String(interview?.status || '')
    if (status === 'shortlisted' && interviewStatus === 'closed') throw new JobError('This recruitment process is already closed. The applicant cannot be short-listed again.', 409)
    const previousStatus = String(current.previous_status || 'new')
    let changed = false
    if (previousStatus !== status) {
      const update = await tx(sql`UPDATE job_applications SET status = ${status}, status_changed_at = UTC_TIMESTAMP(3) WHERE id = ${id} AND status = ${previousStatus}`)
      changed = Number(update.affectedRows || update.rowCount) > 0
    }
    const saved = changed
      ? (await tx(sql`SELECT status, status_changed_at FROM job_applications WHERE id = ${id} LIMIT 1`)).rows[0] as Row
      : { status: previousStatus, status_changed_at: current.previous_status_changed_at }
    const attributes = asObject(current.attributes)
    const jobRole = String(attributes.employmentType || attributes.category_en || attributes.category || 'Position')
    return {
      id: Number(current.id), name: String(current.name || ''), email: String(current.email || ''),
      previousStatus, status: String(saved.status || previousStatus),
      statusChangedAt: iso(saved.status_changed_at as ExternalValue), changed,
      jobTitle: String(current.job_title || ''), jobRole,
    }
  })
}

export async function submitApplication(input: { jobSlug: string; jobRouteParent: string; name?: string; email?: string; phone?: string; coverLetter?: string; resumeToken?: string; customFields?: Record<string, string | number | boolean> }): Promise<{ id: number; jobTitle: string; jobRole: string }> {
  await ensureCmsSchema()
  const name = (input.name || '').trim()
  const email = (input.email || '').trim().toLowerCase()
  const phone = (input.phone || '').trim()
  const coverLetter = (input.coverLetter || '').trim()
  return withDbTransaction(async (tx) => {
    const job = (await tx(sql`
      SELECT id, title_en, attributes FROM cms_content_items
      WHERE component = 'job' AND slug = ${input.jobSlug} AND status = 'published'
        AND COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(attributes, '$.routeParent')), ''), '/careers') = ${input.jobRouteParent}
      LIMIT 1 FOR UPDATE
    `)).rows[0] as Row | undefined
    if (!job) throw new JobError('This job is no longer available.', 404)
    const attributes = asObject(job.attributes)
    const deadline = typeof attributes.deadline === 'string' ? attributes.deadline : ''
    if (!isApplicationDeadlineOpen(deadline)) throw new JobError('The application deadline has passed. Applications are closed for this vacancy.', 410)
    const jobId = Number(job.id)
    if (email) {
      const duplicate = await tx(sql`SELECT id FROM job_applications WHERE job_id = ${jobId} AND LOWER(email) = ${email} LIMIT 1`)
      if (duplicate.rows.length) throw new JobError('You have already applied for this job.', 409)
    }
    let resumeUrl: string | null = null
    if (input.resumeToken) {
      const tokenHash = createHash('sha256').update(input.resumeToken).digest('hex')
      const token = (await tx(sql`
        SELECT media_id FROM job_resume_uploads
        WHERE token_hash = ${tokenHash} AND consumed_at IS NULL AND expires_at > UTC_TIMESTAMP(3)
        LIMIT 1 FOR UPDATE
      `)).rows[0] as Row | undefined
      if (!token) throw new JobError('Your resume upload has expired or was already used. Please upload it again.', 410)
      resumeUrl = `/api/media/${Number(token.media_id)}`
      const claimed = await tx(sql`UPDATE job_resume_uploads SET consumed_at = UTC_TIMESTAMP(3) WHERE token_hash = ${tokenHash} AND consumed_at IS NULL AND expires_at > UTC_TIMESTAMP(3)`)
      if (Number(claimed.affectedRows || claimed.rowCount) < 1) throw new JobError('Your resume upload has expired or was already used. Please upload it again.', 410)
    }
    const inserted = await tx(sql`
      INSERT INTO job_applications (job_id, name, email, phone, cover_letter, resume_url, custom_fields)
      VALUES (${jobId}, ${name}, ${email}, ${phone || null}, ${coverLetter || null}, ${resumeUrl}, ${JSON.stringify(input.customFields || {})})
    `)
    const id = Number(inserted.insertId || 0)
    if (!id) throw new JobError('Your application could not be saved. Please try again.', 500)
    return { id, jobTitle: String(job.title_en || ''), jobRole: categoryValue(attributes, 'en') }
  })
}

export async function updateVacancyDeadline(jobId: number, deadline: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || !isApplicationDeadlineOpen(deadline)) throw new JobError('Choose a valid application deadline that is today or later.')
  await ensureCmsSchema()
  return withDbTransaction(async (tx) => {
    const activeInterview = await tx(sql`SELECT id FROM job_vacancy_interviews WHERE job_id = ${jobId} AND status = 'scheduled' LIMIT 1 FOR UPDATE`)
    if (activeInterview.rows.length) throw new JobError('The interview is already scheduled. Close or reschedule the interview before changing the application deadline.', 409)
    const updated = await tx(sql`
      UPDATE cms_content_items
      SET attributes = JSON_SET(COALESCE(attributes, JSON_OBJECT()), '$.deadline', ${deadline}), updated_at = UTC_TIMESTAMP(3)
      WHERE id = ${jobId} AND component = 'job'
    `)
    if (Number(updated.affectedRows || updated.rowCount) < 1) {
      const exists = await tx(sql`SELECT id FROM cms_content_items WHERE id = ${jobId} AND component = 'job' LIMIT 1`)
      if (!exists.rows.length) throw new JobError('Vacancy not found.', 404)
    }
    return { jobId, deadline, workflowStage: 'new' as const }
  })
}

export type VacancyInterviewAppointment = {
  applicationId: number
  name: string
  email: string
  status: string
  startsAt: string
  endsAt: string
}

export async function listVacancyInterview(jobId: number) {
  await ensureCmsSchema()
  const scheduleResult = await run(sql`
    SELECT vi.id, vi.job_id, vi.starts_at, vi.ends_at, vi.minutes_per_applicant,
      vi.status, vi.revision, vi.closed_at, i.title_en,
      COALESCE(NULLIF(i.attributes->>'employmentType', ''), NULLIF(i.attributes->>'category_en', ''), NULLIF(i.attributes->>'category', ''), 'Position') AS job_role
    FROM job_vacancy_interviews vi
    JOIN cms_content_items i ON i.id = vi.job_id
    WHERE vi.job_id = ${jobId} AND i.component = 'job'
    LIMIT 1
  `)
  const schedule = scheduleResult.rows[0] as Row | undefined
  if (!schedule) throw new JobError('No interview schedule exists for this vacancy.', 404)
  const appointmentResult = await run(sql`
    SELECT ai.application_id, ai.starts_at, ai.ends_at, a.name, a.email, a.status
    FROM job_application_interviews ai
    JOIN job_applications a ON a.id = ai.application_id
    WHERE ai.interview_id = ${Number(schedule.id)}
    ORDER BY ai.starts_at ASC, ai.application_id ASC
  `)
  return {
    id: Number(schedule.id), jobId: Number(schedule.job_id), jobTitle: String(schedule.title_en || ''),
    jobRole: String(schedule.job_role || ''), startsAt: iso(schedule.starts_at as ExternalValue),
    endsAt: iso(schedule.ends_at as ExternalValue), minutesPerApplicant: Number(schedule.minutes_per_applicant || 10),
    status: String(schedule.status || 'scheduled'), revision: Number(schedule.revision || 1),
    closedAt: schedule.closed_at ? iso(schedule.closed_at as ExternalValue) : null,
    appointments: (appointmentResult.rows as Row[]).map((row) => ({
      applicationId: Number(row.application_id), name: String(row.name || ''), email: String(row.email || ''),
      status: String(row.status || 'shortlisted'), startsAt: iso(row.starts_at as ExternalValue), endsAt: iso(row.ends_at as ExternalValue),
    } satisfies VacancyInterviewAppointment)),
  }
}

export async function scheduleVacancyInterview(input: {
  jobId: number; startsAt: string; endsAt: string; minutesPerApplicant: number
}) {
  await ensureCmsSchema()
  const start = new Date(input.startsAt)
  const end = new Date(input.endsAt)
  const minutes = Math.floor(input.minutesPerApplicant)
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) throw new JobError('Choose a valid interview start and end time.')
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) throw new JobError('Interview duration per applicant must be between 1 and 240 minutes.')

  return withDbTransaction(async (tx) => {
    const job = (await tx(sql`SELECT id, title_en, attributes FROM cms_content_items WHERE id = ${input.jobId} AND component = 'job' LIMIT 1 FOR UPDATE`)).rows[0] as Row | undefined
    if (!job) throw new JobError('Vacancy not found.', 404)
    const attributes = asObject(job.attributes)
    const jobRole = String(attributes.employmentType || attributes.category_en || attributes.category || 'Position')
    const shortlistResult = await tx(sql`SELECT id, name, email FROM job_applications WHERE job_id = ${input.jobId} AND status = 'shortlisted' ORDER BY created_at ASC, id ASC FOR UPDATE`)
    const shortlisted = shortlistResult.rows as Row[]
    const applicantCount = shortlisted.length
    if (!applicantCount) throw new JobError('At least one short-listed applicant is required before scheduling an interview.', 409)
    const minimumEnd = start.getTime() + applicantCount * minutes * 60_000
    if (minimumEnd > end.getTime()) throw new JobError(`The selected window is too short. ${applicantCount} short-listed applicants need ${applicantCount * minutes} minutes. Extend the interview end time.`)

    const existing = (await tx(sql`SELECT id, status, revision FROM job_vacancy_interviews WHERE job_id = ${input.jobId} LIMIT 1 FOR UPDATE`)).rows[0] as Row | undefined
    if (existing?.status === 'closed') throw new JobError('This recruitment process is closed. Reopen it before scheduling another interview.', 409)
    if (existing) {
      await tx(sql`
        UPDATE job_vacancy_interviews SET starts_at = ${start}, ends_at = ${end}, minutes_per_applicant = ${minutes},
          status = 'scheduled', revision = revision + 1, closed_at = NULL, updated_at = UTC_TIMESTAMP(3)
        WHERE id = ${Number(existing.id)}
      `)
    } else {
      await tx(sql`INSERT INTO job_vacancy_interviews (job_id, starts_at, ends_at, minutes_per_applicant, status) VALUES (${input.jobId}, ${start}, ${end}, ${minutes}, 'scheduled')`)
    }
    const savedInterview = (await tx(sql`SELECT id, revision FROM job_vacancy_interviews WHERE job_id = ${input.jobId} LIMIT 1`)).rows[0] as Row | undefined
    if (!savedInterview) throw new JobError('The interview schedule could not be saved.', 500)
    const interviewId = Number(savedInterview.id)
    const revision = Number(savedInterview.revision || 1)
    const appointments: VacancyInterviewAppointment[] = []
    for (let index = 0; index < shortlisted.length; index += 1) {
      const applicant = shortlisted[index]
      const slotStart = new Date(start.getTime() + index * minutes * 60_000)
      const slotEnd = new Date(start.getTime() + (index + 1) * minutes * 60_000)
      await tx(sql`
        INSERT INTO job_application_interviews (interview_id, application_id, starts_at, ends_at)
        VALUES (${interviewId}, ${Number(applicant.id)}, ${slotStart}, ${slotEnd})
        ON DUPLICATE KEY UPDATE interview_id = ${interviewId}, starts_at = ${slotStart}, ends_at = ${slotEnd}
      `)
      appointments.push({ applicationId: Number(applicant.id), name: String(applicant.name || ''), email: String(applicant.email || ''), status: 'shortlisted', startsAt: slotStart.toISOString(), endsAt: slotEnd.toISOString() })
    }
    return {
      interviewId, revision, appointments, jobId: input.jobId,
      jobTitle: String(job.title_en || ''), jobRole,
      startsAt: start.toISOString(), endsAt: end.toISOString(), minutesPerApplicant: minutes,
      rescheduled: revision > 1,
    }
  })
}

export async function extendVacancyInterview(jobId: number, newEndsAt: string) {
  const end = new Date(newEndsAt)
  if (!Number.isFinite(end.getTime())) throw new JobError('Choose a valid extended end time.')
  await ensureCmsSchema()
  return withDbTransaction(async (tx) => {
    const current = (await tx(sql`
      SELECT vi.id, vi.ends_at, vi.starts_at,
        (SELECT MAX(ai.ends_at) FROM job_application_interviews ai WHERE ai.interview_id = vi.id) AS last_appointment_end
      FROM job_vacancy_interviews vi WHERE vi.job_id = ${jobId} AND vi.status = 'scheduled' LIMIT 1 FOR UPDATE
    `)).rows[0] as Row | undefined
    if (!current) throw new JobError('The interview is not active, or the new end time must be later than the current end time.', 409)
    const currentEnd = new Date(current.ends_at as string | Date)
    const lastAppointmentEnd = current.last_appointment_end ? new Date(current.last_appointment_end as string | Date) : new Date(current.starts_at as string | Date)
    if (end <= currentEnd || currentEnd < lastAppointmentEnd) throw new JobError('The interview is not active, or the new end time must be later than the current end time.', 409)
    await tx(sql`UPDATE job_vacancy_interviews SET ends_at = ${end}, updated_at = UTC_TIMESTAMP(3) WHERE id = ${Number(current.id)} AND status = 'scheduled'`)
    return { jobId, endsAt: end.toISOString() }
  })
}

export async function closeVacancyInterview(jobId: number) {
  await ensureCmsSchema()
  return withDbTransaction(async (tx) => {
    const schedule = (await tx(sql`SELECT id FROM job_vacancy_interviews WHERE job_id = ${jobId} AND status = 'scheduled' LIMIT 1 FOR UPDATE`)).rows[0] as Row | undefined
    if (!schedule) throw new JobError('No active interview schedule was found for this vacancy.', 404)
    await tx(sql`SELECT id FROM job_applications WHERE job_id = ${jobId} FOR UPDATE`)
    const remainingResult = await tx(sql`SELECT COUNT(*) AS total FROM job_applications WHERE job_id = ${jobId} AND status = 'shortlisted'`)
    const remaining = Number((remainingResult.rows[0] as Row | undefined)?.total || 0)
    if (remaining > 0) throw new JobError(`Resolve all ${remaining} short-listed applicants by marking them hired or rejected before closing the interview.`, 409)
    const result = await tx(sql`UPDATE job_vacancy_interviews SET status = 'closed', closed_at = UTC_TIMESTAMP(3), updated_at = UTC_TIMESTAMP(3) WHERE id = ${Number(schedule.id)} AND status = 'scheduled'`)
    if (Number(result.affectedRows || result.rowCount) < 1) throw new JobError('The interview schedule changed. Refresh and try again.', 409)
    return { jobId, status: 'processed' as const }
  })
}

