import { redirect } from 'next/navigation'

/** The CMS is the only sign-in surface; keep the previous login URL working. */
export default function LegacyLoginRedirect() {
  redirect('/admin/login')
}
