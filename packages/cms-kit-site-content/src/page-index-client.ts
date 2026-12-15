import { adminRequest } from '@cms-kit/core/client/http'

export type PageIndexItem = { slug: string; title: { en: string; bn: string }; subtitle?: { en: string; bn: string }; status: string; sortOrder: number; updatedAt?: string; navigationId?: number; navigationVisible?: boolean; navigationLabel?: string; navigationPath?: string; navigationLevel?: number; navigationSortPath?: string }

/** Pages offered as parents for content records. Served by the page-builder plugin; the editor degrades gracefully without it. */
export const getPageIndex = () => adminRequest<{ availablePages: PageIndexItem[] }>('/api/admin/content/index', {}, 'Unable to load the page list.')
