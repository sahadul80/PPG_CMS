import { NextResponse } from 'next/server'
import { getNavigationTree, type NavNode } from '../navigation.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function visibleOnly(nodes: NavNode[]): NavNode[] {
  return nodes.filter((node) => node.visible).map((node) => ({ ...node, children: visibleOnly(node.children) }))
}

/** Public navigation tree: only visible items. */
export async function GET() {
  try {
    const groups = await getNavigationTree()
    return NextResponse.json({ groups: groups.map((group) => ({ ...group, items: visibleOnly(group.items) })) }, { headers: { 'Cache-Control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300' } })
  } catch (error) {
    console.error('[navigation] public read failed', error)
    return NextResponse.json({ error: 'Navigation is unavailable.' }, { status: 503 })
  }
}
