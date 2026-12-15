import { redirect } from 'next/navigation'

/** Preserve legacy bookmarks while routing all careers content through the CMS. */
export default function LegacyJobOpportunitiesPage() {
  redirect('/careers')
}
