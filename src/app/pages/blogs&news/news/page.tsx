import { redirect } from 'next/navigation'

/** Canonical spelling removes the legacy ampersand from the route segment. */
export default function LegacyNewsRedirect() {
  redirect('/pages/blogs-news/news')
}
