import type { Profile } from "../config.js";
import type { JobDetail, MatchResult } from "../types.js";
import { getClient, MODEL } from "./client.js";

const SYSTEM = `You are an expert cover letter writer. You write concise, specific, \
honest cover letters that reference real details from the job posting and the \
candidate's actual background. Never invent experience, skills, or credentials the \
candidate does not have. No generic filler like "I am a hard worker" - every sentence \
should be specific to this candidate and this job. Output only the cover letter body \
text, no subject line, no markdown formatting, no placeholders like [Company Name].`;

export async function generateCoverLetter(
  job: JobDetail,
  match: MatchResult,
  profile: Profile,
): Promise<string> {
  const prompt = `## Candidate CV
${profile.cvText}

## Candidate summary
${profile.summary}

## Job posting
Title: ${job.title}
Company: ${job.company}
Location: ${job.location}
Description:
${job.descriptionText}

## Why this candidate is a fit (from earlier scoring, for your reference only)
${match.rationale}
Matched: ${match.matchedKeywords.join(", ")}

## Task
Write a tailored cover letter (3-4 short paragraphs, plain text) from ${profile.fullName} \
applying to this role at ${job.company}. Reference 1-2 specific, true details from the \
CV and 1-2 specific details from the job posting. Sign off with "${profile.fullName}".`;

  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });
  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Expected a text response from Claude");
  }
  return textBlock.text.trim();
}
