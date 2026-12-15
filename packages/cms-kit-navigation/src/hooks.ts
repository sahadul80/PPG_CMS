import type { ExternalValue } from '@cms-kit/core/types/json'
import type { CmsDbExecutor } from '@cms-kit/core/server/db'

/**
 * Navigation creates a page document whenever a menu of type "page" is created or renamed.
 * Storage of those documents belongs to the page-builder plugin, which registers itself here.
 * Without a page store, menus are still managed; they simply have no page content scaffolded.
 */
export type NavigationHooks = {
  savePage(slug: string, value: ExternalValue, actorEmail?: string, execute?: CmsDbExecutor): Promise<void>
}
const KEY = '__cmsKitNavigationHooks'
type G = typeof globalThis & { [KEY]?: NavigationHooks }
const noop: NavigationHooks = { savePage: async () => undefined }

export const registerNavigationHooks = (hooks: NavigationHooks) => { (globalThis as G)[KEY] = hooks }
export const getNavigationHooks = (): NavigationHooks => (globalThis as G)[KEY] ?? noop
