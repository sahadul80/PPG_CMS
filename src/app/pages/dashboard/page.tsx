import { redirect } from 'next/navigation'

/** The former dashboard URL now opens the CMS admin workspace. */
export default function LegacyDashboardRedirect() {
  redirect('/admin')
}
