import { NextResponse } from 'next/server'
import { z } from 'zod'
import { failure, requireAdmin } from '@cms-kit/core/server/guard'
import { createMenu, deleteMenu, getNavigationTree, saveNavigationOrder, setMenuVisibility, updateMenu, type MoveNode } from '../navigation.js'
import { auditAdminAction } from '@cms-kit/core/server/security'

const fields = { labelEn: z.string().trim().min(1).max(120), labelBn: z.string().trim().max(120).default(''), slug: z.string().trim().max(500).default(''), renderedComponents: z.array(z.string()).default([]), menuType: z.enum(['page', 'external', 'folder']).default('page'), sectionCount: z.number().int().min(1).max(12).default(1), sectionContentType: z.enum(['richText', 'stats', 'cards', 'gallery', 'timeline', 'diagram', 'table', 'video', 'cta', 'noticeList', 'contact', 'donation', 'carousel', 'contentFeed', 'reports']).default('richText'), sectionButtonType: z.enum(['none', 'primary', 'secondary', 'both']).default('none'), typography: z.object({ fontFamily: z.enum(['inherit', 'system', 'arial', 'georgia', 'times', 'inter', 'roboto']).optional(), fontWeight: z.union([z.literal(300), z.literal(400), z.literal(500), z.literal(600), z.literal(700), z.literal(800), z.literal(900)]).optional(), fontSize: z.number().min(10).max(64).optional(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), letterSpacing: z.number().min(-0.1).max(0.5).optional(), lineHeight: z.number().min(0.8).max(2.5).optional() }).optional().nullable().transform((value) => value ?? undefined) }
const createSchema = z.object({ groupKey: z.string().min(1).max(120), parentId: z.number().int().positive(), ...fields })
const updateSchema = z.object({ id: z.number().int().positive(), parentId: z.number().int().positive(), expectedVersion: z.number().int().positive(), ...fields })
const moveNode: z.ZodType<MoveNode> = z.lazy(() => z.object({ id: z.number().int().positive(), version: z.number().int().positive(), children: z.array(moveNode).optional() }))
const orderSchema = z.object({ groupKey: z.string().min(1), tree: z.array(moveNode) })
const visibilitySchema = z.object({ action: z.literal('visibility'), id: z.number().int().positive(), visible: z.boolean(), expectedVersion: z.number().int().positive() })
const noStore = { 'Cache-Control': 'no-store' }

export async function GET() {
  const { denied } = await requireAdmin()
  if (denied) return denied
  try { return NextResponse.json({ groups: await getNavigationTree() }, { headers: noStore }) } catch (e) { return failure(e, 'Unable to load navigation.') }
}

export async function POST(req: Request) {
  const guard = await requireAdmin('admin', 'editor')
  if (guard.denied) return guard.denied
  const admin = guard.admin!
  const body = createSchema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'Check the menu name, destination URL, section count and menu settings.' }, { status: 400 })
  try {
    const result = await createMenu(body.data, admin.email)
    await auditAdminAction({ actorEmail: admin.email, action: 'navigation.create', entity: 'nav_item', entityId: String(result.id), metadata: { slug: result.slug }, request: req })
    return NextResponse.json({ ok: true, ...result })
  } catch (e) { return failure(e, 'Unable to create the menu.') }
}

export async function PUT(req: Request) {
  const guard = await requireAdmin('admin', 'editor')
  if (guard.denied) return guard.denied
  const admin = guard.admin!
  const body = updateSchema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'Invalid menu details.' }, { status: 400 })
  try {
    await updateMenu(body.data.id, body.data, admin.email)
    await auditAdminAction({ actorEmail: admin.email, action: 'navigation.update', entity: 'nav_item', entityId: String(body.data.id), metadata: { parentId: body.data.parentId }, request: req })
    return NextResponse.json({ ok: true })
  } catch (e) { return failure(e, 'Unable to update the menu.') }
}

export async function PATCH(req: Request) {
  const guard = await requireAdmin('admin', 'editor')
  if (guard.denied) return guard.denied
  const admin = guard.admin!
  const payload = await req.json().catch(() => null)
  const visibility = visibilitySchema.safeParse(payload)
  if (visibility.success) {
    try {
      const result = await setMenuVisibility(visibility.data.id, visibility.data.visible, visibility.data.expectedVersion)
      await auditAdminAction({ actorEmail: admin.email, action: 'navigation.visibility', entity: 'nav_item', entityId: String(result.id), metadata: { visible: result.visible }, request: req })
      return NextResponse.json({ ok: true, ...result })
    } catch (e) { return failure(e, 'Unable to update menu visibility.') }
  }
  const body = orderSchema.safeParse(payload)
  if (!body.success) return NextResponse.json({ error: 'Invalid navigation order.' }, { status: 400 })
  try {
    await saveNavigationOrder(body.data.groupKey, body.data.tree)
    await auditAdminAction({ actorEmail: admin.email, action: 'navigation.reorder', entity: 'nav_group', entityId: body.data.groupKey, request: req })
    return NextResponse.json({ ok: true })
  } catch (e) { return failure(e, 'Unable to save the navigation order.') }
}

export async function DELETE(req: Request) {
  const guard = await requireAdmin('admin', 'editor')
  if (guard.denied) return guard.denied
  const admin = guard.admin!
  const url = new URL(req.url)
  const id = Number(url.searchParams.get('id'))
  const expectedVersion = Number(url.searchParams.get('expectedVersion'))
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'Menu id is required.' }, { status: 400 })
  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) return NextResponse.json({ error: 'Reload navigation before deleting this menu.' }, { status: 409 })
  try {
    const result = await deleteMenu(id, { expectedVersion })
    await auditAdminAction({ actorEmail: admin.email, action: 'navigation.delete', entity: 'nav_item', entityId: String(id), metadata: result, request: req })
    return NextResponse.json({ ok: true, ...result })
  } catch (e) { return failure(e, 'Unable to remove the menu.') }
}
