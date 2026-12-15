import { PpgPageShell } from './components/ppg-page-shell'
import { PpgTemplateAction, PpgTemplateEyebrow } from './components/template/ppg-template-ui'

export default function NotFound() {
  return (
    <PpgPageShell>
      <main className="ppg-container ppg-template-not-found">
        <section className="ppg-template-not-found-panel">
          <PpgTemplateEyebrow>PEOPLE PULSE GLOBAL LTD · PAGE NOT FOUND</PpgTemplateEyebrow>
          <h1>This page could not be found.</h1>
          <p>The page may have moved, the link may be incorrect, or the opportunity may no longer be available. Browse the published pages from the main navigation.</p>
          <div className="ppg-template-not-found-actions">
            <PpgTemplateAction href="/" variant="primary">Return home</PpgTemplateAction>
            <PpgTemplateAction href="/services" variant="secondary">Explore services</PpgTemplateAction>
          </div>
        </section>
      </main>
    </PpgPageShell>
  )
}
