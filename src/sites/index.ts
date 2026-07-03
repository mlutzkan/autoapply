import type { SiteId } from "../types.js";
import type { JobSite } from "./types.js";
import { devbg } from "./devbg.js";
import { jobsbg } from "./jobsbg.js";
import { linkedin } from "./linkedin.js";

export const sites: Record<SiteId, JobSite> = {
  linkedin,
  jobsbg,
  devbg,
};
