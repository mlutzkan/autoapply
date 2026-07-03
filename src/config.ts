import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { load as parseYaml } from "js-yaml";
import { z } from "zod";
import type { SiteId } from "./types.js";

const CriteriaSchema = z.object({
  roles: z.array(z.string()).min(1),
  locations: z.array(z.string()).min(1),
  remoteOnly: z.boolean().default(false),
  seniority: z.array(z.string()).default([]),
  keywordsInclude: z.array(z.string()).default([]),
  keywordsExclude: z.array(z.string()).default([]),
  excludeCompanies: z.array(z.string()).default([]),
  salaryMinBGN: z.number().nullable().default(null),
  minMatchScore: z.number().min(0).max(100).default(70),
  maxApplicationsPerRun: z.number().min(1).default(10),
  sites: z.object({
    linkedin: z.boolean().default(true),
    jobsbg: z.boolean().default(true),
    devbg: z.boolean().default(true),
  }),
});

const ProfileSchema = z.object({
  fullName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().default(""),
  linkedinProfileUrl: z.string().default(""),
  cvPath: z.string().min(1),
  cvTextPath: z.string().min(1),
  summary: z.string().min(1),
});

export type Criteria = z.infer<typeof CriteriaSchema>;
export type Profile = z.infer<typeof ProfileSchema> & { cvText: string };

const CONFIG_DIR = path.resolve(process.cwd(), "config");

function loadYamlFile(filename: string): unknown {
  const filePath = path.join(CONFIG_DIR, filename);
  if (!existsSync(filePath)) {
    throw new Error(
      `Missing ${filePath}. Copy config/${filename.replace(".yaml", ".example.yaml")} to config/${filename} and edit it first.`,
    );
  }
  return parseYaml(readFileSync(filePath, "utf-8"));
}

export function loadCriteria(): Criteria {
  return CriteriaSchema.parse(loadYamlFile("criteria.yaml"));
}

export function loadProfile(): Profile {
  const raw = ProfileSchema.parse(loadYamlFile("profile.yaml"));
  const cvTextPath = path.resolve(process.cwd(), raw.cvTextPath);
  if (!existsSync(cvTextPath)) {
    throw new Error(
      `CV text file not found at ${cvTextPath}. Create it (a plain-text/markdown copy of your CV) so the LLM can use it as context.`,
    );
  }
  const cvPath = path.resolve(process.cwd(), raw.cvPath);
  if (!existsSync(cvPath)) {
    throw new Error(
      `CV file not found at ${cvPath}. Place your CV there (used as the application attachment).`,
    );
  }
  return { ...raw, cvText: readFileSync(cvTextPath, "utf-8") };
}

export function enabledSites(criteria: Criteria): SiteId[] {
  return (Object.keys(criteria.sites) as SiteId[]).filter((s) => criteria.sites[s]);
}
