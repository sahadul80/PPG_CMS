import { NextResponse } from 'next/server'
import { getAdminSession } from '@cms-kit/core/server/adminAuth'
import { getCmsMenuIndex } from '../documents.js'

export async function GET() {
  if (!(await getAdminSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await getCmsMenuIndex(), {
    headers: { 'Cache-Control': 'no-store' },
  })
}
