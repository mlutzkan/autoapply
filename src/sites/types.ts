import type { Criteria, Profile } from "../config.js";
import type { JobDetail, JobListing } from "../types.js";

export interface ApplyResult {
  success: boolean;
  error?: string;
}

/**
 * Adapter for one job site. `search` and `getDetail` only browse public
 * pages. `apply` is the only method that submits anything, and it is only
 * ever called on records a human has approved in the review queue.
 */
export interface JobSite {
  id: "linkedin" | "jobsbg" | "devbg";

  search(criteria: Criteria): Promise<JobListing[]>;

  getDetail(listing: JobListing): Promise<JobDetail>;

  apply(job: JobDetail, coverLetter: string, profile: Profile): Promise<ApplyResult>;
}
