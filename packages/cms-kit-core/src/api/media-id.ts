import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db } from '../server/db.js'
import { mediaBlobs, mediaItems } from '../server/schema.js'
import { getAdminSession, hasAdminRole } from '../server/adminAuth.js'
import { getActiveCmsSiteId } from '../server/activeSite.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function safeContentType(value: string | null | undefined, src: string) {
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'application/pdf'])
  if (value && allowed.has(value.toLowerCase())) return value.toLowerCase()
  const extension = src.toLowerCase().split(/[?#]/)[0].split('.').pop()
  const types: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
    avif: 'image/avif', gif: 'image/gif', pdf: 'application/pdf',
  }
  return extension ? types[extension] || 'application/octet-stream' : 'application/octet-stream'
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const numericId = Number(id)
  if (!Number.isSafeInteger(numericId) || numericId <= 0) return new NextResponse('Not found', { status: 404 })
  if (!db) return new NextResponse('MySQL database is not configured.', { status: 503 })

  try {
    const siteId = await getActiveCmsSiteId()
    const [media] = await db.select({
      id: mediaItems.id,
      src: mediaItems.src,
      contentType: mediaItems.contentType,
      sizeBytes: mediaItems.sizeBytes,
      isPublic: mediaItems.isPublic,
      status: mediaItems.status,
      kind: mediaItems.kind,
    }).from(mediaItems).where(and(eq(mediaItems.id, numericId), eq(mediaItems.siteId, siteId))).limit(1)

    if (!media || media.status !== 'ready') return new NextResponse('Not found', { status: 404 })

    // Public uploads are limited to images and explicitly approved PDF documents.
    const publicMedia = media.isPublic && (media.kind === 'image' || (media.kind === 'document' && media.contentType === 'application/pdf'))
    if (!publicMedia) {
      const admin = await getAdminSession()
      if (!admin) return new NextResponse('Authentication required to access this media.', { status: 401 })
      if (!hasAdminRole(admin, 'admin', 'editor')) return new NextResponse('Forbidden.', { status: 403 })
    }

    const [blob] = await db.select({ data: mediaBlobs.blobData, sha256: mediaBlobs.sha256 })
      .from(mediaBlobs).where(eq(mediaBlobs.mediaId, media.id)).limit(1)

    // Older installations may still have a public external media URL but no MySQL blob.
    // Preserve those already-public links without depending on storage credentials.
    if (!blob?.data) {
      if (publicMedia && typeof media.src === 'string' && /^https:\/\//i.test(media.src)) {
        return NextResponse.redirect(media.src, { status: 307, headers: { 'Cache-Control': 'public, max-age=300' } })
      }
      return new NextResponse('This legacy file is not present in MySQL. Upload it again through CMS Media to store it in the database.', { status: 404 })
    }

    const contentType = safeContentType(media.contentType, media.src)
    const headers = new Headers({
      'Content-Type': contentType,
      'Content-Length': String(media.sizeBytes ?? blob.data.byteLength),
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': publicMedia ? 'public, max-age=86400, stale-while-revalidate=604800' : 'private, no-store',
      'Content-Disposition': contentType === 'application/pdf' ? 'inline; filename="document.pdf"' : 'inline',
      ETag: `"${blob.sha256}"`,
    })
    return new Response(new Uint8Array(blob.data), { status: 200, headers })
  } catch (error) {
    console.error('MySQL media read failed', { mediaId: numericId, error })
    return new NextResponse('Media is temporarily unavailable from MySQL.', { status: 503 })
  }
}
