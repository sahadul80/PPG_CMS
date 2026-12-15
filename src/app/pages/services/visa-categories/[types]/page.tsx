import { redirect } from 'next/navigation'

type Props = { params: Promise<{ types: string }> }

/** Preserve older category links and resolve them to CMS-authored visa detail pages. */
export default async function LegacyVisaCategoryRedirect({ params }: Props) {
  const { types } = await params
  const slug = types.trim().toLowerCase().replace(/\s+/g, '-')
  redirect(`/services/visa-processing/${encodeURIComponent(slug)}`)
}
