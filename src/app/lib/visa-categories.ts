import visaData from "./seed/visa-categories.json";

export type VisaSubtype = {
  name: string;
  description?: string;
  eligibility?: string;
  processing_time?: string;
  validity?: string;
  image?: { path: string; alt?: string };
};

export type VisaCategory = {
  type: string;
  subtypes: VisaSubtype[];
};

export const visaCategories = visaData.visa_categories as VisaCategory[];

export function slugifyVisaCategory(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
