/**
 * Bundled bootstrap/recovery content.
 *
 * The original application shipped organisation-specific seed data here. The toolkit ships none: every export is
 * empty by default, and a host may call `registerFallbacks()` once at start-up to provide its own bundled
 * content (used only when the database has no row for a requested page/menu).
 */
import type { Branch } from '../types/branch.js'
import type { PageData } from '../types/entityType.js'

export type FallbackContent = {
  branches: Branch[]
  allPages: Record<string, PageData>
}
const state: FallbackContent = { branches: [], allPages: {} }

export function registerFallbacks(content: Partial<FallbackContent>) { Object.assign(state, content) }
export const getFallbackBranches = (): Branch[] => state.branches
export const getFallbackPages = (): Record<string, PageData> => state.allPages

/** Backwards compatible names used by moved modules. */
export const BRANCHES: Branch[] = state.branches
export const SITE_FALLBACKS = { branches: BRANCHES, allPages: state.allPages } as const
