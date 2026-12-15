import "server-only";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Mail, MapPin, Phone, ArrowUpRight } from "lucide-react";
import type { ExternalValue } from "@cms-kit/core/types/json";
import { readCmsSettingValue } from "@cms-kit/core/server/settings-store";
import { getSiteGlobal } from "@cms-kit/page-builder/documents";
import { mediaSource } from "@cms-kit/core/mediaUrl";
import { getNavigationTree, type NavNode, type NavGroupTree } from "@cms-kit/navigation/navigation";
import {
  FOOTER_CONFIG_SETTING_KEY,
  normalizeFooterConfig,
  type FooterConfig,
  type FooterSection,
} from "@cms-kit/navigation/footer/footerConfig";

type Props = {
  inner?: boolean;
  companyName?: string;
  companyEmail?: string;
  companyPhone?: string;
  companyAddress?: string;
  footerNote?: string;
};

const DEFAULT_COMPANY = {
  name: "",
  email: "",
  phone: "",
  address: "",
};

async function loadFooterConfig(): Promise<FooterConfig | null> {
  try {
    const stored = await readCmsSettingValue<ExternalValue>(FOOTER_CONFIG_SETTING_KEY);
    return stored ? normalizeFooterConfig(stored) : null;
  } catch {
    // Footer settings are optional chrome: a settings lookup failure must not
    // prevent the CMS-authored page body from rendering. No content is invented.
    return null;
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function englishText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  const record = asRecord(value);
  return typeof record.en === "string" ? record.en.trim() : "";
}

function FooterLinkItem({ label, href, style }: { label: string; href: string; style: CSSProperties }) {
  const external = /^(https?:|mailto:|tel:)/i.test(href);
  return external
    ? <a href={href} style={style} target={/^https?:/i.test(href) ? "_blank" : undefined} rel={/^https?:/i.test(href) ? "noopener noreferrer" : undefined}>{label}</a>
    : <Link href={href} style={style}>{label}</Link>;
}

function FooterSectionView({
  section,
  email,
  phones,
  address,
  navigationLinks,
  linkStyle,
  titleStyle,
}: {
  section: FooterSection;
  email: string;
  phones: string[];
  address: string;
  navigationLinks: Array<{ id: string; label: string; href: string }>;
  linkStyle: CSSProperties;
  titleStyle: CSSProperties;
}) {
  if (!section.enabled) return null;
  return (
    <div className="ppg-footer-column">
      <h3 style={titleStyle}>{section.titleEn}</h3>
      {section.kind === "contact" ? (
        <>
          {section.showEmail && email ? <a href={`mailto:${email}`} style={linkStyle}><Mail size={13} /> {email}</a> : null}
          {section.showPhones ? phones.map((phone, index) => <a key={`${phone}-${index}`} href={`tel:${phone.replace(/[^+\d]/g, "")}`} style={linkStyle}><Phone size={13} /> {phone}</a>) : null}
          {section.showAddress && address ? <span><MapPin size={13} /> {address}</span> : null}
          <Link href="/contact" style={linkStyle}>Send an enquiry <ArrowUpRight size={14} /></Link>
        </>
      ) : (
        (section.kind === "navigation" ? navigationLinks : section.links.map((item) => ({ id: item.id, label: item.labelEn, href: item.href })))
          .map((item) => <FooterLinkItem key={item.id} label={item.label} href={item.href} style={linkStyle} />)
      )}
    </div>
  );
}

export default async function PpgCmsFooter({
  inner = false,
  companyName = DEFAULT_COMPANY.name,
  companyEmail = DEFAULT_COMPANY.email,
  companyPhone = DEFAULT_COMPANY.phone,
  companyAddress = DEFAULT_COMPANY.address,
  footerNote = "",
}: Props) {
  const [config, global, navigationGroups, websiteEssentials] = await Promise.all([
    loadFooterConfig(),
    getSiteGlobal().catch(() => null),
    getNavigationTree().catch(() => [] as NavGroupTree[]),
    readCmsSettingValue<ExternalValue>("cms-document:website-essentials.json").catch(() => null),
  ]);
  if (!config || !config.enabled) return null;

  const portfolio = asRecord(asRecord(global).portfolio);
  const brand = asRecord(portfolio.brandIdentity);
  const contact = asRecord(asRecord(global).contactInfo);
  const images = asRecord(asRecord(global).images);
  const resolvedCompanyName = englishText(brand.name) || englishText(asRecord(asRecord(global).siteIdentity).name) || companyName;
  const resolvedEmail = typeof contact.email === "string" && contact.email.trim() ? contact.email.trim() : companyEmail;
  const additionalPhones = Array.isArray(contact.phones) ? contact.phones.filter((value): value is string => typeof value === "string" && value.trim().length > 0) : [];
  const primaryPhone = typeof contact.primaryPhone === "string" && contact.primaryPhone.trim() ? contact.primaryPhone.trim() : companyPhone;
  const resolvedPhones = Array.from(new Set([primaryPhone, ...additionalPhones].filter(Boolean)));
  const resolvedAddress = englishText(contact.address) || companyAddress;
  const flattenNavigation = (nodes: NavNode[]): Array<{ id: string; label: string; href: string }> => nodes.flatMap((node) => {
    const current = node.visible && !node.isLandingPage && node.menuType !== "folder" && node.slug
      ? [{ id: String(node.id), label: node.labelEn, href: node.slug }]
      : [];
    return [...current, ...flattenNavigation(node.children || [])];
  });
  const navigationLinks = navigationGroups.flatMap((group) => flattenNavigation(group.items));
  const websiteSocials = asRecord(asRecord(websiteEssentials).socials);
  const portfolioSocials = asRecord(contact.socials);
  const socialValues = [
    ["LinkedIn", portfolioSocials.linkedin || websiteSocials.linkedin],
    ["Facebook", websiteSocials.facebook || portfolioSocials.facebook],
    ["Instagram", websiteSocials.instagram || portfolioSocials.instagram],
    ["YouTube", websiteSocials.youtube || portfolioSocials.youtube],
  ] as const;
  const socials = socialValues.flatMap(([label, value]) => {
    if (typeof value !== "string" || !value.trim()) return [];
    try { const url = new URL(value.trim()); return url.protocol === "https:" ? [{ label, href: url.toString() }] : []; }
    catch { return []; }
  });
  const resolvedLogo = mediaSource(brand.logo) || mediaSource(images.logo);
  const resolvedTagline = englishText(brand.tagline) || englishText(brand.descriptor);
  const resolvedSummary = englishText(brand.summary) || footerNote;
  const enabledSections = config.sections.filter((section) => section.enabled);
  const sectionColumns = Math.max(0, config.layoutColumns - (config.showBrand ? 1 : 0));
  const gridTemplate = config.showBrand
    ? `minmax(0, 1.35fr)${sectionColumns ? ` repeat(${sectionColumns}, minmax(0, 1fr))` : ""}`
    : `repeat(${config.layoutColumns}, minmax(0, 1fr))`;
  const gridStyle = { "--ppg-footer-grid-template": gridTemplate } as CSSProperties;

  const titleStyle: CSSProperties = {
    color: config.typography.titleColor,
    fontFamily: config.typography.titleFontFamily === "inherit" ? undefined : config.typography.titleFontFamily,
    fontSize: `${config.typography.titleSize}px`,
    fontWeight: config.typography.titleWeight,
  };
  const linkStyle: CSSProperties = {
    color: config.typography.linkColor,
    fontFamily: config.typography.bodyFontFamily === "inherit" ? undefined : config.typography.bodyFontFamily,
    fontSize: `${config.typography.linkSize}px`,
    fontWeight: config.typography.linkWeight,
  };
  const bodyStyle: CSSProperties = {
    color: config.typography.bodyColor,
    fontFamily: config.typography.bodyFontFamily === "inherit" ? undefined : config.typography.bodyFontFamily,
    fontSize: `${config.typography.bodySize}px`,
  };

  return (
    <footer className={`ppg-footer ppg-footer-restored${inner ? " ppg-inner-footer" : ""}`}>
      <div className="ppg-container ppg-footer-grid" style={gridStyle}>
        {config.showBrand ? (
          <div className="ppg-footer-identity">
            <Link href="/" className="ppg-footer-brand">
              {config.showLogo && resolvedLogo ? <Image src={resolvedLogo} alt={`${resolvedCompanyName} logo`} width={52} height={52} unoptimized /> : null}
              <span><strong>{resolvedCompanyName}</strong></span>
            </Link>
            {config.showTagline ? <p style={bodyStyle}>{resolvedTagline}</p> : null}
            {config.showSummary ? <div className="ppg-footer-social-note" style={bodyStyle}>{resolvedSummary}</div> : null}
            {config.showSocial && socials.length ? <div className="ppg-footer-social-links">{socials.map((item) => <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer">{item.label}</a>)}</div> : null}
          </div>
        ) : null}
        {enabledSections.map((section) => (
          <FooterSectionView key={section.id} section={section} email={resolvedEmail} phones={resolvedPhones} address={resolvedAddress} navigationLinks={navigationLinks} linkStyle={linkStyle} titleStyle={titleStyle} />
        ))}
      </div>
      {config.showCopyright ? (
        <div className="ppg-container ppg-footer-bottom">
          <span>© {new Date().getFullYear()} {resolvedCompanyName}. All rights reserved.</span>
          <span>{resolvedSummary || resolvedTagline}</span>
        </div>
      ) : null}
    </footer>
  );
}
