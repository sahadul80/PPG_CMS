import { adminRequest } from '@cms-kit/core/client/http'
import type { ExternalValue } from '@cms-kit/core/types/json'
import type { FooterConfig } from './footerConfig.js'
import type { NavGroupTree } from '../navigation.js'

export const getAdminNavigationTree = () =>
  adminRequest<{ groups?: NavGroupTree[] }>('/api/admin/navigation', {}, 'Unable to load navigation.')

export const getAdminFooterConfig = () =>
  adminRequest<{ footer?: ExternalValue }>('/api/admin/footer', {}, 'Unable to load footer settings.')

export const saveAdminFooterConfig = (footer: FooterConfig) =>
  adminRequest<{ footer?: ExternalValue }>('/api/admin/footer', {
    method: 'PUT',
    json: { footer: footer as unknown as Record<string, unknown> },
  }, 'Unable to save footer settings.')
