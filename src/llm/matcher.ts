import type { Criteria, Profile } from "../config.js";
import type { JobDetail, MatchResult } from "../types.js";
import { extractJson } from "./client.js";

const SYSTEM = `You are a careful job-fit evaluator. You compare a candidate's CV and \
stated criteria against a job posting and output a strict, honest fit assessment. \
Do not inflate scores to be agreeable - the candidate relies on this score to decide \
whether to spend time applying. Respond with ONLY a JSON object, no other text.`;

export async function scoreJobFit(
  job: JobDetail,
  profile: Profile,
  criteria: Criteria,
): Promise<MatchResult> {
  const prompt = `## Candidate CV
${profile.cvText}

## Candidate summary
${profile.summary}

## Candidate criteria
Desired roles: ${criteria.roles.join(", ")}
Desired locations: ${criteria.locations.join(", ")} (remote only: ${criteria.remoteOnly})
Desired seniority: ${criteria.seniority.join(", ") || "any"}
Must-have keywords/skills (nice to have, not strict): ${criteria.keywordsInclude.join(", ") || "none"}
Disqualifying keywords: ${criteria.keywordsExclude.join(", ") || "none"}
Minimum salary (BGN/month, if known): ${criteria.salaryMinBGN ?? "not specified"}
Companies to avoid: ${criteria.excludeCompanies.join(", ") || "none"}

## Job posting
Title: ${job.title}
Company: ${job.company}
Location: ${job.location}
Source: ${job.site}
Description:
${job.descriptionText}

## Task
Score how well this job fits the candidate from 0-100, where 100 is a perfect fit \
across role, seniority, location/remote constraints, skills overlap, and no \
disqualifying factors (excluded company, disqualifying keywords, salary below minimum \
if stated in the posting). Penalize heavily for any hard disqualifier.

Respond with ONLY this JSON shape:
{
  "score": <integer 0-100>,
  "rationale": "<2-3 sentences explaining the score>",
  "matchedKeywords": ["<skills/keywords from the posting that match the candidate>"],
  "concerns": ["<any red flags or mismatches, empty array if none>"]
}`;

  return extractJson<MatchResult>(prompt, SYSTEM);
}
