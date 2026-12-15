import "server-only";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import PpgSiteHeader from "./ppg-site-header";
import PpgFloatingActions from "./ppg-floating-actions";
import PpgStartupGuide from "./ppg-startup-guide";
import PpgCmsFooter from "./ppg-cms-footer";
import PpgCmsPage from "./ppg-cms-page";
import { getPublishedPage, getSiteGlobal } from "@cms-kit/page-builder/documents";
import type { PageData } from '@cms-kit/core/types/entityType';
import { mediaSource } from '@cms-kit/core/mediaUrl';
import { getActiveCmsSite } from '@cms-kit/settings/site-config';

type Props = { children?: ReactNode; slug?: string; page?: PageData | null };

/** Renders every routed page from its canonical MySQL Page Builder document. */
export async function PpgPageShell({ children, slug, page: suppliedPage }: Props) {
  const [cmsPage, global] = await Promise.all([
    suppliedPage ? Promise.resolve(suppliedPage) : slug ? getPublishedPage(slug) : Promise.resolve(null),
    getSiteGlobal().catch(() => null),
  ]);
  if (slug && !cmsPage) notFound();
  const globalRecord = (value: unknown): Record<string, unknown> => {
    if (typeof value === 'string') { try { const parsed = JSON.parse(value); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}; } catch { return {}; } }
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  };
  const globalDocument = globalRecord(global);
  const activeSite = await getActiveCmsSite().catch(() => null);
  const siteSettings = activeSite?.settings ?? {};
  const visibilityValue = siteSettings.visibility;
  const visibility = visibilityValue && typeof visibilityValue === 'object' && !Array.isArray(visibilityValue) ? visibilityValue as Record<string, unknown> : {};
  const parkingMode = visibility.mode === 'parking';
  const parkingHeading = typeof visibility.heading === 'string' && visibility.heading.trim() ? visibility.heading.trim() : 'We are preparing something better.';
  const parkingMessage = typeof visibility.message === 'string' && visibility.message.trim() ? visibility.message.trim() : 'Our website is temporarily unavailable while we make improvements. Please check back soon.';
  const contact = globalRecord(globalDocument.contactInfo);
  const portfolio = globalRecord(globalDocument.portfolio);
  const brand = globalRecord(portfolio.brandIdentity);
  const images = globalRecord(globalDocument.images);
  const brandNameValue = brand.name && typeof brand.name === 'object' ? globalRecord(brand.name).en : brand.name;
  const brandName = typeof brandNameValue === 'string' ? brandNameValue : typeof globalRecord(globalDocument.siteIdentity).name === 'string' ? String(globalRecord(globalDocument.siteIdentity).name) : '';
  const brandLogo = mediaSource(brand.logo) || mediaSource(images.logo);
  const phones = Array.isArray(contact.phones) ? contact.phones.filter((item): item is string => typeof item === 'string' && !!item.trim()) : [];
  const emails = Array.isArray(contact.emails) ? contact.emails.filter((item): item is string => typeof item === 'string' && !!item.trim()) : [];
  const phoneNumber = phones[0] || (typeof contact.primaryPhone === 'string' ? contact.primaryPhone : '');
  const whatsappNumber = String(contact.whatsapp || phoneNumber).replace(/[^0-9]/g, '');
  const email = emails[0] || (typeof contact.email === 'string' ? contact.email : '');
  if (parkingMode) {
    return (
      <main className="ppg-parking-mode" data-site-mode="parking">
        <div className="ppg-parking-card">
          <p className="ppg-parking-eyebrow">{brandName || 'PEOPLE PULSE GLOBAL LTD'}</p>
          <span className="ppg-parking-mark" aria-hidden="true">PPG</span>
          <h1>{parkingHeading}</h1>
          <p>{parkingMessage}</p>
          <a href="mailto:info@peoplepulseglobal.com">Contact our team</a>
        </div>
      </main>
    );
  }
  return (
    <div className="ppg-site ppg-template-site ppg-inner-site" data-site-mode="live">
      <PpgSiteHeader />
      {cmsPage ? <PpgCmsPage page={cmsPage} brandName={brandName} /> : children}
      <PpgCmsFooter inner />
      <PpgFloatingActions phoneNumber={phoneNumber} whatsappNumber={whatsappNumber} email={email} />
      <PpgStartupGuide kind="site" brandName={brandName} logo={brandLogo} />
    </div>
  );
}
