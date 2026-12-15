import { NextResponse } from 'next/server'
import { getPublishedPage } from '@cms-kit/page-builder/documents'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const page = await getPublishedPage('/pages/services/student-admission')
    if (!page) return NextResponse.json({ message: 'The student-admission page is not published in Page Builder.' }, { status: 404 })
    return NextResponse.json(page)
  } catch {
    return NextResponse.json({ message: 'Student-admission content is unavailable from the CMS database.' }, { status: 503 })
  }
}
