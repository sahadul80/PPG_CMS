import { and, eq, or } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '../server/db.js'
import { mediaBlobs, mediaItems } from '../server/schema.js'
import { getActiveCmsSiteId } from '../server/activeSite.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function safeImageContentType(value: string | null | undefined, key: string) {
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'])
  if (value && allowed.has(value.toLowerCase())) return value.toLowerCase()
  const extension = key.toLowerCase().split(/[?#]/)[0].split('.').pop()
  const types: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif' }
  return extension ? types[extension] || 'application/octet-stream' : 'application/octet-stream'
}

/** Compatibility endpoint for older content rows that store `media/...` keys instead of media IDs. */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params
  const key = Array.isArray(parts) ? parts.join('/') : ''
  if (!key.startsWith('media/') || key.split('/').some((part) => !part || part === '.' || part === '..' || part.includes('\\'))) {
    return new NextResponse('Not found', { status: 404 })
  }
  if (!db) return new NextResponse('MySQL database is not configured.', { status: 503 })

  try {
    const siteId = await getActiveCmsSiteId()
    const [media] = await db.select({
      id: mediaItems.id,
      src: mediaItems.src,
      storageKey: mediaItems.storageKey,
      contentType: mediaItems.contentType,
      sizeBytes: mediaItems.sizeBytes,
    }).from(mediaItems).where(and(
      eq(mediaItems.siteId, siteId),
      or(eq(mediaItems.storageKey, key), eq(mediaItems.src, key)),
      eq(mediaItems.status, 'ready'),
      eq(mediaItems.isPublic, true),
      eq(mediaItems.kind, 'image'),
    )).limit(1)

    if (!media) return new NextResponse('Public image not found', { status: 404 })
    const [blob] = await db.select({ data: mediaBlobs.blobData, sha256: mediaBlobs.sha256 })
      .from(mediaBlobs).where(eq(mediaBlobs.mediaId, media.id)).limit(1)

    if (!blob?.data) {
      if (typeof media.src === 'string' && /^https:\/\//i.test(media.src)) {
        return NextResponse.redirect(media.src, { status: 307, headers: { 'Cache-Control': 'public, max-age=300' } })
      }
      return new NextResponse('This legacy image is not stored in MySQL. Upload it again through CMS Media.', { status: 404 })
    }

    const contentType = safeImageContentType(media.contentType, key)
    return new Response(new Uint8Array(blob.data), { status: 200, headers: {
      'Content-Type': contentType,
      'Content-Length': String(media.sizeBytes ?? blob.data.byteLength),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      ETag: `"${blob.sha256}"`,
    } })
  } catch (error) {
    console.error('MySQL legacy media lookup failed', { key, error })
    return new NextResponse('Media is temporarily unavailable from MySQL.', { status: 503 })
  }
}
