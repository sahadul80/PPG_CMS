import type { AdminNavEntry, AdminPage, ApiRoute, CmsBranding, CmsInstance, CmsOptions, CmsPlugin, HttpMethod } from './plugin.js'
import { runMigrations } from './server/migrate.js'

const GLOBAL_KEY = '__cmsKitInstance'
type GlobalWithCms = typeof globalThis & { [GLOBAL_KEY]?: CmsInstance }

/** The instance created by the host's `createCms()` call (shared across Next.js bundles). */
export function getCms(): CmsInstance | undefined {
  return (globalThis as GlobalWithCms)[GLOBAL_KEY]
}

function sortPlugins(plugins: CmsPlugin[]): CmsPlugin[] {
  const byId = new Map<string, CmsPlugin>()
  for (const plugin of plugins) {
    if (byId.has(plugin.id)) throw new Error(`Duplicate CMS plugin id "${plugin.id}".`)
    byId.set(plugin.id, plugin)
  }
  const ordered: CmsPlugin[] = []
  const state = new Map<string, 'visiting' | 'done'>()
  const visit = (plugin: CmsPlugin, trail: string[]) => {
    if (state.get(plugin.id) === 'done') return
    if (state.get(plugin.id) === 'visiting') throw new Error(`Circular CMS plugin dependency: ${[...trail, plugin.id].join(' -> ')}`)
    state.set(plugin.id, 'visiting')
    for (const dependency of plugin.dependsOn ?? []) {
      const found = byId.get(dependency)
      if (!found) throw new Error(`CMS plugin "${plugin.id}" requires plugin "${dependency}", which is not registered.`)
      visit(found, [...trail, plugin.id])
    }
    state.set(plugin.id, 'done')
    ordered.push(plugin)
  }
  plugins.forEach((plugin) => visit(plugin, []))
  return ordered
}

type CompiledRoute = { plugin: string; segments: string[]; handlers: ApiRoute['handlers'] }
function compileRoute(plugin: string, route: ApiRoute): CompiledRoute {
  return { plugin, segments: route.path.split('/').filter(Boolean), handlers: route.handlers }
}
function matchRoute(route: CompiledRoute, parts: string[]): Record<string, string> | null {
  const params: Record<string, string> = {}
  for (let index = 0; index < route.segments.length; index += 1) {
    const expected = route.segments[index]
    if (expected.startsWith('*')) { params[expected.slice(1)] = parts.slice(index).join('/'); return parts.length > index ? params : null }
    const actual = parts[index]
    if (actual === undefined) return null
    if (expected.startsWith(':')) params[expected.slice(1)] = decodeURIComponent(actual)
    else if (expected !== actual) return null
  }
  return parts.length === route.segments.length ? params : null
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
}

const DEFAULT_BRANDING: CmsBranding = { name: 'Content Management', tagline: 'Content management' }

export function createCms(options: CmsOptions): CmsInstance {
  const plugins = sortPlugins(options.plugins)
  const basePath = (options.basePath ?? '/admin').replace(/\/+$/, '') || '/admin'
  const apiBase = (options.apiBase ?? '/api/cms').replace(/\/+$/, '')
  const branding: CmsBranding = { ...DEFAULT_BRANDING, ...options.branding }

  // Static segments win over parameters, so `media/by-key/*key` beats `media/:id`.
  const routes = plugins
    .flatMap((plugin) => (plugin.api ?? []).map((route) => compileRoute(plugin.id, route)))
    .sort((a, b) => {
      const weight = (route: CompiledRoute) => route.segments.reduce((sum, segment) => sum + (segment.startsWith('*') ? 0 : segment.startsWith(':') ? 1 : 3), 0)
      return weight(b) - weight(a)
    })

  const dispatch = (method: HttpMethod) => async (request: Request, context: { params: Promise<Record<string, string | string[] | undefined>> }) => {
    const resolved = await context.params
    const raw = Object.values(resolved).find((value): value is string[] => Array.isArray(value)) ?? []
    const parts = raw.filter(Boolean)
    let allowed = false
    for (const route of routes) {
      const params = matchRoute(route, parts)
      if (!params) continue
      const handler = route.handlers[method]
      if (!handler) { allowed = true; continue }
      return handler(request, { params: Promise.resolve(params) })
    }
    return allowed ? json(405, { error: 'Method not allowed.' }) : json(404, { error: 'Not found.' })
  }

  const instance: CmsInstance = {
    basePath, apiBase, branding, plugins,
    getPlugin: (id) => plugins.find((plugin) => plugin.id === id),
    apiHandlers: () => ({ GET: dispatch('GET'), POST: dispatch('POST'), PUT: dispatch('PUT'), PATCH: dispatch('PATCH'), DELETE: dispatch('DELETE') }),
    adminNav: () => plugins.flatMap((plugin) => plugin.admin?.nav ?? []),
    adminPages: (): Array<AdminPage & { pluginId: string }> => plugins.flatMap((plugin) => (plugin.admin?.pages ?? []).map((page) => ({ ...page, pluginId: plugin.id }))),
    migrate: (migrateOptions) => runMigrations(plugins, migrateOptions),
  }
  ;(globalThis as GlobalWithCms)[GLOBAL_KEY] = instance
  return instance
}

export type { AdminNavEntry }
