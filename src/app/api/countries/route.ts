import { NextResponse } from 'next/server'

/** Country data is not a separate hard-coded JSON resource; manage destinations in CMS content collections. */
export async function GET() {
  return NextResponse.json({ message: 'This legacy endpoint has been retired. Destination information must be published through CMS-managed page content.' }, { status: 410 })
}
