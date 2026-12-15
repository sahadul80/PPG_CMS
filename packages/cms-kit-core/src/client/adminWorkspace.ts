import { adminRequest } from './http.js'

export type ProviderHealth = {
  mode: 'mysql-primary' | 'unavailable'
  note?: string
}

/** Read the authoritative CMS data-provider health from the authenticated admin API. */
export const getAdminProviderHealth = () =>
  adminRequest<ProviderHealth>(
    '/api/admin/data-provider',
    { headers: { Accept: 'application/json' } },
    'Unable to determine data provider health.',
  )
