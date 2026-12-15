import { redirect } from 'next/navigation'

/** Canonical route spelling removes legacy punctuation from the slug. */
export default function LegacyStudySupportRedirect() {
  redirect('/pages/study/help-support')
}
