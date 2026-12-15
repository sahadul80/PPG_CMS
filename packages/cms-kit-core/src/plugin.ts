import type { ComponentType } from 'react'
import type { JsonValue } from './types/json.js'

export type CmsRole = 'admin' | 'editor' | 'analyst'
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** Same shape as a Next.js route handler context so existing handlers work unchanged. */
export type ApiHandlerContext = { params: Promise<Record<string, string>> }
export type ApiHandler = (request: Request, context: ApiHandlerContext) => Response | Promise<Response>

export type ApiRoute = {
  /**
   * Path below the API base. `:name` captures one segment, `*name` captures the rest.
   * Examples: `admin/navigation`, `media/:id`, `media/by-key/*key`.
   */
  path: string
  handlers: Partial<Record<HttpMethod, ApiHandler>>
}

/** Pick only HTTP-method exports from a Next.js style route module. */
export function routeHandlers(module: Record<string, unknown>): ApiRoute['handlers'] {
  const handlers: ApiRoute['handlers'] = {}
  for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const) {
    const candidate = module[method]
    if (typeof candidate === 'function') handlers[method] = candidate as ApiHandler
  }
  return handlers
}
export function route(path: string, module: Record<string, unknown>): ApiRoute {
  return { path, handlers: routeHandlers(module) }
}

/** Props the admin host passes to every plugin page. */
export type AdminPageProps = { role: CmsRole; email: string }

export type AdminPage = {
  /** Path below the admin base, e.g. `navigation` renders at `/admin/navigation`. */
  path: string
  title: string
  /** Client component rendered inside the admin shell. */
  component: ComponentType<AdminPageProps>
  roles?: CmsRole[]
}

export type AdminNavLink = { label: string; href: string; icon?: string }
export type AdminNavEntry =
  | { kind: 'link'; key: string; section: string; label: string; icon?: string; href: string }
  | { kind: 'group'; key: string; section: string; label: string; icon?: string; children: AdminNavLink[] }

export type Migration = {
  id: string
  sql: string
}

export type CmsPlugin = {
  /** Unique, stable id, e.g. `navigation`. */
  id: string
  name: string
  version: string
  /** Plugin ids that must also be registered (and are migrated first). */
  dependsOn?: string[]
  migrations?: Migration[]
  /** table -> columns that must exist; checked by `ensureCmsSchema()`. */
  requiredColumns?: Record<string, readonly string[]>
  api?: ApiRoute[]
  admin?: { pages: AdminPage[]; nav: AdminNavEntry[] }
  /** Serializable configuration made available to this plugin's client modules. */
  clientConfig?: Record<string, JsonValue>
}

export type CmsBranding = { name: string; tagline?: string; logoSrc?: string; websiteUrl?: string }

export type CmsOptions = {
  plugins: CmsPlugin[]
  /** URL prefix of the admin app. Default `/admin`. */
  basePath?: string
  /** URL prefix of the API catch-all route. Default `/api/cms`. */
  apiBase?: string
  branding?: Partial<CmsBranding>
}

export type CmsInstance = {
  readonly basePath: string
  readonly apiBase: string
  readonly branding: CmsBranding
  readonly plugins: readonly CmsPlugin[]
  getPlugin(id: string): CmsPlugin | undefined
  /** Route handlers for `app/api/cms/[[...path]]/route.ts`. */
  apiHandlers(): Record<HttpMethod, (request: Request, context: { params: Promise<Record<string, string | string[] | undefined>> }) => Promise<Response>>
  /** Merged navigation for the admin shell. */
  adminNav(): AdminNavEntry[]
  adminPages(): Array<AdminPage & { pluginId: string }>
  /** Apply every plugin's pending migrations (ordered by dependency). */
  migrate(options?: { log?: (message: string) => void }): Promise<void>
}
