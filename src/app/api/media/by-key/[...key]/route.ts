/**
 * Backwards-compatible legacy-key media endpoint.
 *
 * Next.js statically analyzes route-segment configuration, so runtime and dynamic
 * must be declared in this route file rather than re-exported from the CMS package.
 */
export { GET } from '@cms-kit/core/api/media-by-key'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
