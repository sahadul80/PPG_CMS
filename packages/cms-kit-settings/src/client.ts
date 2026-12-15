import { adminRequest } from '@cms-kit/core/client/http'
import type { ExternalValue } from '@cms-kit/core/types/json'
import type { SiteIdentity } from '@cms-kit/core/types/site'
import type { WebsiteEssentials } from './websiteEssentials.js'

export type WebsiteEssentialsResponse = {
  data: WebsiteEssentials
  configured: boolean
}

export type MediaUploadResult = {
  src: string
}


/** Read normalized website essentials through the configured CMS API base. */
export async function getWebsiteEssentials(): Promise<WebsiteEssentialsResponse> {
  const payload = await adminRequest<{ data?: WebsiteEssentials; configured?: boolean }>(
    '/api/admin/website-essentials',
    { cache: 'no-store' },
    'Unable to load website settings.',
  )
  if (!payload.data) throw new Error('The website settings response was incomplete.')
  return { data: payload.data, configured: payload.configured === true }
}

/** Persist the full website essentials document through the authenticated admin route. */
export function saveWebsiteEssentials(value: ExternalValue): Promise<{ ok?: boolean; data?: WebsiteEssentials }> {
  return adminRequest<{ ok?: boolean; data?: WebsiteEssentials }>('/api/admin/website-essentials', {
    method: 'PUT', json: value,
  }, 'Could not save website essentials.')
}

/** Upload media, parse the response and return only the validated media URL. */
export function uploadAdminMedia(form: FormData): Promise<MediaUploadResult> {
  return adminRequest<{ src?: string }>('/api/admin/media/upload', {
    method: 'POST', body: form,
  }, 'The media upload failed.').then((payload) => {
    if (typeof payload.src !== 'string' || !payload.src) throw new Error('The media upload response did not contain a media URL.')
    return { src: payload.src }
  })
}
