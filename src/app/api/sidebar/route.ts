import { NextResponse } from 'next/server'
import { getNavigationTree } from '@cms-kit/navigation/navigation'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const navigation = await getNavigationTree()
    return NextResponse.json({ navigation })
  } catch {
    return NextResponse.json({ message: 'Navigation is unavailable from the CMS database.' }, { status: 503 })
  }
}
