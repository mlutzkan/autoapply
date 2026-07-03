import type { Criteria, Profile } from "../config.js";
import type { ApplyResult, JobSite } from "./types.js";
import type { JobDetail, JobListing } from "../types.js";
import { openSession, politeDelay } from "./browser.js";

// NOTE: jobs.bg is unreachable from this sandbox's network policy, so these
// selectors were written from general knowledge of the site rather than a
// live DOM inspection, and WILL likely need small fixes on first real run.
// Run `npm run inspect -- https://www.jobs.bg/front_job_search.php` locally
// to dump the live page structure and correct the selectors below - they're
// kept in one place on purpose to make that a small diff.
const BASE_URL = "https://www.jobs.bg";
const SEARCH_URL = `${BASE_URL}/front_job_search.php`;
const SELECTORS = {
  searchBox: "input[name=keywords], input[type=search], input[type=text]",
  jobRow: "a[href*='job/'], a[href*='ad_view.php']",
  description: ".job-description, #job_ad, article, main",
  applyButton: "a:has-text('Apply'), button:has-text('Apply'), a:has-text('Кандидатствай')",
};

export const jobsbg: JobSite = {
  id: "jobsbg",

  async search(criteria: Criteria): Promise<JobListing[]> {
    const { browser, context } = await openSession({ headless: true });
    try {
      const page = await context.newPage();
      const listings: JobListing[] = [];
      for (const role of criteria.roles) {
        await page.goto(SEARCH_URL, { waitUntil: "domcontentloaded" });
        const box = page.locator(SELECTORS.searchBox).first();
        if (await box.count()) {
          await box.fill(role);
          await box.press("Enter");
          await page.waitForLoadState("domcontentloaded");
        }
        await politeDelay();

        const rows = await page.locator(SELECTORS.jobRow).all();
        for (const row of rows) {
          const href = await row.getAttribute("href");
          const title = (await row.textContent())?.trim();
          if (!href || !title) continue;
          const url = href.startsWith("http") ? href : `${BASE_URL}/${href.replace(/^\//, "")}`;
          listings.push({
            site: "jobsbg",
            externalId: url,
            url,
            title,
            company: "",
            location: "",
          });
        }
      }
      return dedupeByUrl(listings);
    } finally {
      await browser.close();
    }
  },

  async getDetail(listing: JobListing): Promise<JobDetail> {
    const { browser, context } = await openSession({ headless: true });
    try {
      const page = await context.newPage();
      await page.goto(listing.url, { waitUntil: "domcontentloaded" });
      await politeDelay();
      const descriptionText =
        (await page.locator(SELECTORS.description).first().innerText().catch(() => null)) ||
        (await page.locator("body").innerText());
      return {
        ...listing,
        descriptionText: descriptionText.slice(0, 8000),
        applyMethod: "site_form",
      };
    } finally {
      await browser.close();
    }
  },

  async apply(job: JobDetail, coverLetter: string, profile: Profile): Promise<ApplyResult> {
    const storageStatePath = process.env.JOBSBG_STORAGE_STATE;
    const { browser, context } = await openSession({
      headless: false,
      storageStatePath,
    });
    try {
      const page = await context.newPage();
      await page.goto(job.url, { waitUntil: "domcontentloaded" });
      await politeDelay();

      const applyButton = page.locator(SELECTORS.applyButton).first();
      if ((await applyButton.count()) === 0) {
        return { success: false, error: "Could not find an apply button on the job page." };
      }
      await applyButton.click();
      await politeDelay();

      const fileInput = page.locator("input[type=file]").first();
      if (await fileInput.count()) {
        await fileInput.setInputFiles(profile.cvPath);
      }
      const coverLetterField = page.locator("textarea, [contenteditable=true]").first();
      if (await coverLetterField.count()) {
        await coverLetterField.fill(coverLetter);
      }

      // Same as devbg: intentionally not clicking final submit until the
      // form flow has been confirmed against the live site by a human.
      return {
        success: false,
        error:
          "Form filled but not submitted - jobs.bg apply flow is unverified. Review the open browser window and submit manually, then adjust src/sites/jobsbg.ts to automate the final submit.",
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    } finally {
      await browser.close();
    }
  },
};

function dedupeByUrl(listings: JobListing[]): JobListing[] {
  const seen = new Set<string>();
  return listings.filter((l) => {
    if (seen.has(l.url)) return false;
    seen.add(l.url);
    return true;
  });
}
