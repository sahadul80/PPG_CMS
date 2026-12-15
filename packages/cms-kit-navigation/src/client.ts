import { adminRequest } from '@cms-kit/core/client/http'
import type { CmsTypography, Section } from '@cms-kit/core/types/entityType'

export type MenuType = 'page' | 'external' | 'folder'
export type SectionButtonType = 'none' | 'primary' | 'secondary' | 'both'
export type NavNode = { id: number; version: number; parentId?: number | null; labelEn: string; labelBn: string; slug: string; isLandingPage?: boolean; renderedComponents: Section['type'][]; menuType: MenuType; visible: boolean; sectionCount: number; sectionContentType: Section['type']; sectionButtonType: SectionButtonType; typography?: CmsTypography; children: NavNode[] }
export type NavGroup = { id: number; key: string; labelEn: string; labelBn: string; landingId: number; items: NavNode[] }
export type MenuInput = { labelEn: string; labelBn: string; slug: string; renderedComponents: Section['type'][]; menuType: MenuType; sectionCount: number; sectionContentType: Section['type']; sectionButtonType: SectionButtonType; typography?: CmsTypography }
export type MoveNode = { id: number; version: number; children?: MoveNode[] }

export const getNavigation = async () => (await adminRequest<{ groups: NavGroup[] }>('/api/admin/navigation', {}, 'Unable to load navigation.')).groups
export const addMenu = (groupKey: string, parentId: number, input: MenuInput) => adminRequest('/api/admin/navigation', { method: 'POST', json: { groupKey, parentId, ...input } }, 'Unable to add the menu.')
export const modifyMenu = (id: number, input: MenuInput & { parentId: number; expectedVersion: number }) => adminRequest('/api/admin/navigation', { method: 'PUT', json: { id, ...input } }, 'Unable to modify the menu.')
export const removeMenu = (id: number, expectedVersion: number) => adminRequest<{ menus: number; pages: number }>(`/api/admin/navigation?id=${id}&expectedVersion=${expectedVersion}`, { method: 'DELETE' }, 'Unable to remove the menu.')
export const saveMenuOrder = (groupKey: string, tree: MoveNode[]) => adminRequest('/api/admin/navigation', { method: 'PATCH', json: { groupKey, tree } }, 'Unable to save the new order.')

export const setNavigationVisibility = (id: number, visible: boolean, expectedVersion: number) => adminRequest<{ ok: boolean; version: number; updatedAt: string }>('/api/admin/navigation', { method: 'PATCH', json: { action: 'visibility', id, visible, expectedVersion } }, 'Unable to change menu visibility.')
