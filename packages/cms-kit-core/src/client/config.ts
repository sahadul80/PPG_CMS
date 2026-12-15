import type { JsonValue } from '../types/json.js'
import type { CmsBranding } from '../plugin.js'

export type CmsClientConfig = {
  apiBase: string
  adminBase: string
  branding: CmsBranding
  /** Per-plugin serializable configuration (`CmsPlugin.clientConfig`). */
  plugins: Record<string, Record<string, JsonValue>>
}

const KEY = '__cmsKitClientConfig'
type G = typeof globalThis & { [KEY]?: CmsClientConfig }
const DEFAULTS: CmsClientConfig = { apiBase: '/api/cms', adminBase: '/admin', branding: { name: 'Content Management' }, plugins: {} }

/** Called once by `<CmsClientBootstrap>`; stored on globalThis so every chunk shares it. */
export function configureClient(config: CmsClientConfig) { (globalThis as G)[KEY] = config }
export const getClientConfig = (): CmsClientConfig => (globalThis as G)[KEY] ?? DEFAULTS
export function getPluginClientConfig<T extends Record<string, JsonValue> = Record<string, JsonValue>>(id: string): T | undefined {
  return getClientConfig().plugins[id] as T | undefined
}

/** `/api/admin/x` (the original route spelling) -> `${apiBase}/admin/x`. Other URLs pass through. */
export function apiUrl(url: string): string {
  return url.startsWith('/api/') ? getClientConfig().apiBase + url.slice(4) : url
}
/** `/admin/login` (or `/login`) -> `${adminBase}/login`. */
export function adminUrl(path = ''): string {
  const base = getClientConfig().adminBase
  const clean = path.replace(/^\/?admin(?=\/|$)/, '').replace(/^\/+/, '')
  return clean ? `${base}/${clean}` : base
}
