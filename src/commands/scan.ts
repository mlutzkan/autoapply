import { enabledSites, loadCriteria, loadProfile, type Criteria } from "../config.js";
import { scoreJobFit } from "../llm/matcher.js";
import { generateCoverLetter } from "../llm/coverLetter.js";
import { sites } from "../sites/index.js";
import { Store } from "../store.js";
import type { ApplicationRecord, JobListing } from "../types.js";

function isHardExcluded(listing: JobListing, criteria: Criteria): string | undefined {
  const title = listing.title.toLowerCase();
  for (const kw of criteria.keywordsExclude) {
    if (title.includes(kw.toLowerCase())) return `title contains excluded keyword "${kw}"`;
  }
  for (const company of criteria.excludeCompanies) {
    if (listing.company.toLowerCase() === company.toLowerCase()) {
      return `company "${company}" is excluded`;
    }
  }
  return undefined;
}

export async function scanCommand(): Promise<void> {
  const criteria = loadCriteria();
  const profile = loadProfile();
  const store = new Store();

  let newCount = 0;
  let queuedCount = 0;
  let lowScoreCount = 0;
  let excludedCount = 0;
  let errorCount = 0;

  for (const siteId of enabledSites(criteria)) {
    const site = sites[siteId];
    console.log(`\n[${siteId}] searching...`);
    let listings: JobListing[];
    try {
      listings = await site.search(criteria);
    } catch (err) {
      console.error(`[${siteId}] search failed:`, err instanceof Error ? err.message : err);
      errorCount++;
      continue;
    }
    console.log(`[${siteId}] found ${listings.length} candidate listings`);

    for (const listing of listings) {
      const id = `${listing.site}:${listing.externalId}`;
      if (store.has(id)) continue;
      newCount++;

      const excludeReason = isHardExcluded(listing, criteria);
      if (excludeReason) {
        excludedCount++;
        continue;
      }

      try {
        const job = await site.getDetail(listing);
        const match = await scoreJobFit(job, profile, criteria);

        const now = new Date().toISOString();
        if (match.score < criteria.minMatchScore) {
          const record: ApplicationRecord = {
            id,
            job,
            match,
            status: "scored_low",
            createdAt: now,
            updatedAt: now,
          };
          store.upsert(record);
          lowScoreCount++;
          continue;
        }

        const coverLetter = await generateCoverLetter(job, match, profile);
        const record: ApplicationRecord = {
          id,
          job,
          match,
          coverLetter,
          status: "pending_review",
          createdAt: now,
          updatedAt: now,
        };
        store.upsert(record);
        queuedCount++;
        console.log(`  + queued for review: "${job.title}" @ ${job.company} (score ${match.score})`);
      } catch (err) {
        console.error(`  ! failed on "${listing.title}":`, err instanceof Error ? err.message : err);
        errorCount++;
      }
    }
  }

  console.log(`\nDone. ${newCount} new listings seen, ${queuedCount} queued for review, ` +
    `${lowScoreCount} below match threshold, ${excludedCount} hard-excluded, ${errorCount} errors.`);
  if (queuedCount > 0) {
    console.log(`Run "npm run review" to look through the queue.`);
  }
}
