import { adminRequest } from './http.js'

export type MediaUploadResult = { src: string }

/** Upload media, parse the response and return only the validated media URL. */
export function uploadAdminMedia(form: FormData): Promise<MediaUploadResult> {
  return adminRequest<{ src?: string }>('/api/admin/media/upload', {
    method: 'POST', body: form,
  }, 'The media upload failed.').then((payload) => {
    if (typeof payload.src !== 'string' || !payload.src) throw new Error('The media upload response did not contain a media URL.')
    return { src: payload.src }
  })
}
