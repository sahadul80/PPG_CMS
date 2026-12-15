import { redirect } from 'next/navigation'

/** The visa catalogue is managed in Page Builder under the canonical service route. */
export default function LegacyVisaCategoriesRedirect() {
  redirect('/services/visa-processing')
}
