
import { createHash } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { db } from './db.js'
import { requestIp } from './security.js'
import { assertRequiredColumns } from './schema-validation.js'

let tableReady: Promise<void> | null = null

async function ensureTable() {
  if (!db) {
    throw new Error('Database is required for public API rate limiting.')
  }

  tableReady ??= assertRequiredColumns(
    db,
    {
      public_api_rate_limits: [
        'scope',
        'subject_hash',
        'window_started_at',
        'attempts',
        'updated_at',
      ],
    },
    'Public API rate limiting',
  ).catch((error) => {
    tableReady = null
    throw error
  })

  await tableReady
}

export type RateLimitRule = {
  scope: string
  subject: string
  limit: number
  windowSeconds: number
}

export type RateLimitResult = {
  allowed: boolean
  retryAfter: number
}

/** Atomic MySQL counter; safe across serverless instances and concurrent requests. */
export async function enforcePublicRateLimit(
  rule: RateLimitRule,
): Promise<RateLimitResult> {
  if (!db) {
    throw new Error('Database is required for public API rate limiting.')
  }

  if (
    !/^[a-z0-9:_-]{1,60}$/i.test(rule.scope) ||
    !Number.isInteger(rule.limit) ||
    rule.limit < 1 ||
    !Number.isInteger(rule.windowSeconds) ||
    rule.windowSeconds < 1
  ) {
    throw new Error('Invalid public rate-limit rule.')
  }

  await ensureTable()

  const subjectHash = createHash('sha256')
    .update(rule.subject.trim().toLowerCase())
    .digest('hex')

  await db.execute(sql`
    INSERT INTO public_api_rate_limits (
      scope, subject_hash, window_started_at, attempts, updated_at
    ) VALUES (${rule.scope}, ${subjectHash}, UTC_TIMESTAMP(3), 1, UTC_TIMESTAMP(3))
    ON DUPLICATE KEY UPDATE
      attempts = IF(window_started_at <= DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ${rule.windowSeconds} SECOND), 1, attempts + 1),
      window_started_at = IF(window_started_at <= DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ${rule.windowSeconds} SECOND), UTC_TIMESTAMP(3), window_started_at),
      updated_at = UTC_TIMESTAMP(3)
  `)
  const result = await db.execute(sql`
    SELECT attempts,
      GREATEST(1, CEIL(TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(3), DATE_ADD(window_started_at, INTERVAL ${rule.windowSeconds} SECOND)))) AS retry_after
    FROM public_api_rate_limits
    WHERE scope = ${rule.scope} AND subject_hash = ${subjectHash}
    LIMIT 1
  `)

  const row = result.rows[0] as
    | { attempts: number; retry_after: number }
    | undefined

  if (!row) {
    throw new Error('Public rate-limit counter did not return a result.')
  }

  return {
    allowed: Number(row.attempts) <= rule.limit,
    retryAfter: Math.max(
      1,
      Number(row.retry_after) || rule.windowSeconds,
    ),
  }
}

/**
 * Strict localhost detection.
 * Only applies to development requests on port 3000.
 */
function isLocalhostRequest(request: Request): boolean {
  try {
    const url = new URL(request.url)

    return (
      url.port === '3000' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    )
  } catch {
    return false
  }
}

/**
 * Applies global + trusted-IP + normalized-subject budgets.
 *
 * Local development on localhost:3000 bypasses all rate limits.
 * Production and other hosts retain normal rate limiting.
 */
export async function enforcePublicRequestLimits(input: {
  request: Request
  scope: string
  subject: string
  subjectLimit: number
  subjectWindowSeconds: number
  ipLimit?: number
  ipWindowSeconds?: number
  globalLimit?: number
  globalWindowSeconds?: number
}): Promise<RateLimitResult> {

  // IMPORTANT: Bypass before database access and counter creation.
  if (
    process.env.NODE_ENV === 'development' &&
    isLocalhostRequest(input.request)
  ) {
    return {
      allowed: true,
      retryAfter: 0,
    }
  }

  const rules: RateLimitRule[] = []

  // Global budget
  if (input.globalLimit) {
    rules.push({
      scope: `${input.scope}:global`,
      subject: 'global',
      limit: input.globalLimit,
      windowSeconds: input.globalWindowSeconds || 3600,
    })
  }

  // Trusted IP budget
  const ip = requestIp(input.request)

  if (ip !== 'unknown' && input.ipLimit) {
    rules.push({
      scope: `${input.scope}:ip`,
      subject: ip,
      limit: input.ipLimit,
      windowSeconds: input.ipWindowSeconds || 900,
    })
  }

  // Normalized subject budget
  rules.push({
    scope: `${input.scope}:subject`,
    subject: input.subject,
    limit: input.subjectLimit,
    windowSeconds: input.subjectWindowSeconds,
  })

  // Enforce all configured budgets
  for (const rule of rules) {
    const result = await enforcePublicRateLimit(rule)

    if (!result.allowed) {
      return result
    }
  }

  return {
    allowed: true,
    retryAfter: 0,
  }
}
