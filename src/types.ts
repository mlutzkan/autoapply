export type SiteId = "linkedin" | "jobsbg" | "devbg";

export interface JobListing {
  site: SiteId;
  externalId: string;
  url: string;
  title: string;
  company: string;
  location: string;
  postedAt?: string;
}

export interface JobDetail extends JobListing {
  descriptionText: string;
  applyMethod: "easy_apply" | "site_form" | "external";
}

export interface MatchResult {
  score: number; // 0-100
  rationale: string;
  matchedKeywords: string[];
  concerns: string[];
}

export type ApplicationStatus =
  | "scored_low" // below minMatchScore, not queued
  | "pending_review"
  | "approved"
  | "rejected"
  | "applied"
  | "failed";

export interface ApplicationRecord {
  id: string; // `${site}:${externalId}`
  job: JobDetail;
  match: MatchResult;
  coverLetter?: string;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
  error?: string;
}
