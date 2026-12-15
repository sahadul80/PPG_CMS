/**
 * Resolve CMS media values into public, same-origin URLs.
 * New media uses `/api/cms/media/:id`; older installs may still store an ID alias,
 * `/uploads/media/...`, or a bare `media/...` storage key.
 */
export function normalizeMediaSrc(value: string | null | undefined): string {
  const src = typeof value === 'string' ? value.trim() : ''
  if (!src || /^(?:data|blob|javascript):/i.test(src) || src.startsWith('//')) return ''

  // Current IDs and compatibility URLs are already routable. Keep query strings intact.
  if (/^\/api\/(?:cms\/)?media\//i.test(src)) return src

  let pathname = src.split(/[?#]/, 1)[0]
  try {
    if (/^https?:\/\//i.test(src)) {
      const url = new URL(src)
      pathname = url.pathname
      // A fully-qualified, current API URL should keep its origin.
      if (/^\/api\/(?:cms\/)?media\//i.test(pathname)) return src
    }
  } catch {
    return src
  }

  // Historical rows can contain either `media/...` or `/uploads/media/...`.
  const match = pathname.match(/^\/?(?:uploads\/)?(media\/.+)$/i)
  if (!match) return src

  const key = match[1]
  const encodedKey = key.split('/').map((part) => encodeURIComponent(part)).join('/')
  return `/api/cms/media/by-key/${encodedKey}`
}

/** Accept both URL strings and the `{ src }` / `{ url }` objects used by CMS fields. */
export function mediaSource(value: unknown): string {
  if (typeof value === 'string') return normalizeMediaSrc(value)
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ''
  const record = value as Record<string, unknown>
  const candidate = record.src ?? record.url ?? record.uri ?? record.en
  if (typeof candidate === 'string') return normalizeMediaSrc(candidate)
  return candidate && typeof candidate === 'object' ? mediaSource(candidate) : ''
}
