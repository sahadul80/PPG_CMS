import type { SectionDesign } from '@cms-kit/core/types/entityType'

export type Service = {
  id: string;
  recordId?: number;
  number: string;
  name: string;
  sicCode: string;
  tagline: string;
  serviceCategory?: string;
  categoryDescription?: string;
  description: string;
  features: string[];
  audiences: string[];
  sectors: string[];
  employerNote: string;
  candidateNote: string;
  commitment: string;
  goal: string;
  image?: string;
  imageAlt?: string;
  cleaningVideoType?: "none" | "upload" | "youtube";
  cleaningVideoUrl?: string;
  /** Individually editable visual configuration for this service's full-width section. */
  sectionDesign?: SectionDesign;
  /** Published child service records attached beneath this service page. */
  children?: Service[];
};

export type Operation = {
  id: string;
  recordId?: number;
  title: string;
  summary: string;
  steps: string[];
};

export type CommunityProject = {
  id: string;
  recordId?: number;
  title: string;
  description: string;
  image?: string;
};

export type CmsStatistic = {
  id: string;
  recordId?: number;
  value: string;
  label: string;
  icon: string;
};

export type Inquiry = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  interest: string;
  message: string;
  status: "new" | "in-progress" | "closed";
  createdAt: string;
};

export type JobPosting = {
  id: string;
  title: string;
  slug: string;
  department: string;
  location: string;
  employmentType: string;
  workplace: string;
  summary: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  closingDate: string;
  status: "draft" | "published" | "closed";
  createdAt: string;
  updatedAt: string;
};

export type JobApplicationStatus = "new" | "reviewing" | "shortlisted" | "interview" | "rejected" | "hired";

export type JobApplication = {
  id: string;
  jobId: string;
  jobTitle: string;
  applicantName: string;
  email: string;
  phone: string;
  location: string;
  coverLetter: string;
  cvOriginalName: string;
  cvStorageName: string;
  cvMimeType: string;
  status: JobApplicationStatus;
  createdAt: string;
};

export type CmsContent = {
  schemaVersion?: number;
  company: {
    name: string;
    strapline: string;
    headline: string;
    introduction: string;
    mission: string;
    vision: string;
    values: { id: string; title: string; description: string }[];
    location: string;
    phone: string;
    website: string;
  };
  services: Service[];
  operations: Operation[];
  communityProjects: CommunityProject[];
  reasons: { id: string; title: string; description: string }[];
  statistics: CmsStatistic[];
  contactEmails: { id: string; label: string; email: string }[];
  footerNote: string;
};
