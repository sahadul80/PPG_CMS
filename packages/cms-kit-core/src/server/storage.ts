/**
 * MySQL-backed media storage.
 * File bytes live in `media_blobs`; this module only provides stable key/name helpers.
 * No cloud-storage credentials or third-party object-storage service is required.
 */
export const MYSQL_MEDIA_STORAGE = 'mysql'

export function sanitizeFileName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'upload'
}
