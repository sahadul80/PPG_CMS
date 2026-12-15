import { CmsAdmin } from '@cms-kit/core/admin/host'
import { cms } from '../../../../cms.config'

export const dynamic = 'force-dynamic'

export default async function AdminPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug = [] } = await params
  return <CmsAdmin cms={cms} params={Promise.resolve({ slug })} />
}
