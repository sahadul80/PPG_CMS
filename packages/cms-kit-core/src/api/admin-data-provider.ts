import { NextResponse } from 'next/server'
import { requireAdmin } from '../server/guard.js'
import { db } from '../server/db.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Reports whether the authoritative MySQL data store is available. */
export async function GET() {
  const { denied } = await requireAdmin('admin', 'editor', 'analyst')
  if (denied) return denied
  if (!db) return NextResponse.json({ mode: 'unavailable', note: 'Configure Hostinger MySQL with DATABASE_URL and run npm run cms:migrate.' }, { status: 503 })
  return NextResponse.json({ mode: 'mysql-primary' })
}
