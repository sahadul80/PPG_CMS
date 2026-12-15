import { NextResponse } from 'next/server'
import { unstable_cache } from 'next/cache'
import { readCmsDocument } from '@cms-kit/core/server/document-store'
import { normalizeJobApplicationFormConfig, type JobApplicationFormConfig } from '../jobApplicationForm.js'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const getCachedPublicFormConfig = unstable_cache(
  async () => readCmsDocument<JobApplicationFormConfig>('job-application-form.json'),
  ['cms-public-job-application-form-v2'],
  { revalidate: 300, tags: ['job-application-form'] },
)

export async function GET() {
  try {
    const saved = await getCachedPublicFormConfig()
    if (!saved) return NextResponse.json({ error: 'The job application form is missing from MySQL. Run npm run cms:migrate.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
    return NextResponse.json(normalizeJobApplicationFormConfig(saved), { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } })
  } catch (error) {
    console.error('Unable to load the job application form configuration.', error)
    return NextResponse.json({ error: 'The job application form could not be loaded from MySQL.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
