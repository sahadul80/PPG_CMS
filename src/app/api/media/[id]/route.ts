/**
 * Backwards-compatible public media endpoint for pages saved before the CMS API was namespaced.
 *
 * Next.js statically analyzes route-segment configuration, so runtime and dynamic
 * must be declared in this route file rather than re-exported from the CMS package.
 */
export { GET } from '@cms-kit/core/api/media-id'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
