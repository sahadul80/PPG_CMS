import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import PpgInitialLoader from "./components/ppg-initial-loader";
import { PpgThemeProvider, PPG_THEME_INIT } from "./components/ppg-theme-provider";
import Script from "next/script";
import { getSiteGlobal } from "@cms-kit/page-builder/documents";
import { mediaSource } from "@cms-kit/core/mediaUrl";
import { getActiveCmsSite } from '@cms-kit/settings/site-config';

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === "string") { try { const parsed = JSON.parse(value); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}; } catch { return {}; } }
  return {};
}
function text(value: unknown): string { return typeof value === "string" ? value.trim() : ""; }

export async function generateMetadata(): Promise<Metadata> {
  const [globalResult, activeSite] = await Promise.all([getSiteGlobal().catch(() => null), getActiveCmsSite().catch(() => null)]);
  const global = asRecord(globalResult);
  const visibility = asRecord(activeSite?.settings?.visibility);
  const parkingMode = visibility.mode === 'parking';
  const identity = asRecord(global.siteIdentity);
  const brand = asRecord(asRecord(global.portfolio).brandIdentity);
  const name = text(identity.title) || text(identity.name) || text(asRecord(brand.name).en);
  const description = text(identity.description) || text(asRecord(brand.tagline).en);
  const canonical = text(identity.canonicalUrl);
  const logo = mediaSource(identity.ogImage) || mediaSource(identity.logo) || mediaSource(brand.logo);
  const canonicalUrl = canonical ? new URL(canonical) : undefined;
  const imageUrl = logo ? (logo.startsWith("http") ? logo : new URL(logo, canonicalUrl || "https://www.peoplepulseglobal.com").toString()) : undefined;
  const keywords = Array.isArray(identity.keywords) ? identity.keywords.filter((item): item is string => typeof item === "string") : [];
  return {
    ...(canonicalUrl ? { metadataBase: canonicalUrl } : {}),
    title: name,
    description,
    keywords,
    openGraph: { title: name, description, ...(canonicalUrl ? { url: canonicalUrl } : {}), siteName: name, type: "website", ...(imageUrl ? { images: [{ url: imageUrl, alt: name }] } : {}) },
    twitter: { card: "summary_large_image", title: name, description, ...(imageUrl ? { images: [imageUrl] } : {}) },
    robots: parkingMode ? { index: false, follow: false, noarchive: true } : { index: true, follow: true },
    icons: { icon: "/favicon.ico" },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const global = asRecord(await getSiteGlobal().catch(() => null));
  const identity = asRecord(global.siteIdentity);
  const portfolio = asRecord(global.portfolio);
  const brand = asRecord(portfolio.brandIdentity);
  const contact = asRecord(global.contactInfo);
  const companyName = text(asRecord(brand.name).en) || text(identity.name);
  const canonicalUrl = text(identity.canonicalUrl);
  const logo = mediaSource(brand.logo) || mediaSource(asRecord(global.images).logo);
  const emailList = Array.isArray(contact.emails) ? contact.emails.filter((value): value is string => typeof value === "string" && !!value.trim()) : [];
  const phoneList = Array.isArray(contact.phones) ? contact.phones.filter((value): value is string => typeof value === "string" && !!value.trim()) : [];
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: companyName,
    ...(canonicalUrl ? { url: canonicalUrl } : {}),
    ...(logo ? { logo: logo.startsWith("http") ? logo : new URL(logo, canonicalUrl || "https://www.peoplepulseglobal.com").toString() } : {}),
    ...(emailList[0] ? { email: emailList[0] } : {}),
    ...(phoneList[0] ? { telephone: phoneList[0] } : {}),
    description: text(identity.description),
    areaServed: "United Kingdom",
  };
  return (
    <html lang="en-GB" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700;9..144,800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Script id="ppg-theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: PPG_THEME_INIT }} />
        <PpgThemeProvider>
          <PpgInitialLoader brandName={companyName} logo={logo} />
          {children}
        </PpgThemeProvider>
        <Script id="ppg-organization-schema" type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
      </body>
    </html>
  );
}
