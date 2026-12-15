import { enforcePublicRequestLimits } from '@cms-kit/core/server/publicRateLimit'
import { requestIp } from '@cms-kit/core/server/security'

export { isSameOriginFormRequest, readBoundedJson } from '@cms-kit/core/server/publicRequest'

export function publicFormRateLimit(request: Request, scope: string, subject: string, config?: {
  subjectLimit?: number; subjectWindowSeconds?: number; ipLimit?: number; ipWindowSeconds?: number; globalLimit?: number; globalWindowSeconds?: number
}) {
  const ip = requestIp(request)
  return enforcePublicRequestLimits({
    request, scope, subject: subject || 'anonymous',
    subjectLimit: config?.subjectLimit ?? 4,
    subjectWindowSeconds: config?.subjectWindowSeconds ?? 3600,
    ipLimit: config?.ipLimit ?? 12,
    ipWindowSeconds: config?.ipWindowSeconds ?? 900,
    globalLimit: config?.globalLimit ?? 300,
    globalWindowSeconds: config?.globalWindowSeconds ?? 3600,
  }).then((result) => ({ ...result, clientIpKnown: ip !== 'unknown' }))
}
