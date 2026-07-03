import type { Criteria, Profile } from "../config.js";
import type { ApplyResult, JobSite } from "./types.js";
import type { JobDetail, JobListing } from "../types.js";
import { openSession, politeDelay } from "./browser.js";

// NOTE: linkedin.com is unreachable from this sandbox's network policy, so
// these selectors were written from general knowledge of LinkedIn's jobs UI
// rather than a live DOM inspection, and WILL likely need fixes on first
// real run. LinkedIn also changes its markup and anti-automation defenses
// frequently and more aggressively than most sites - treat this adapter as
// the least reliable of the three, keep runs infrequent and low-volume, and
// never remove the storage-state-based login (a scripted username/password
// login is far more likely to get an account flagged).
//
// Scope, deliberately: only "Easy Apply" postings are auto-filled here.
// Postings that redirect to an external ATS are returned with
// applyMethod: "external" and are surfaced for you to apply to by hand -
// automating arbitrary third-party application forms isn't tractable
// generically and isn't attempted.
const SEARCH_URL = "https://www.linkedin.com/jobs/search/";
const SELECTORS = {
  jobCard: "a.job-card-list__title, .jobs-search-results__list-item a[href*='/jobs/view/']",
  title: ".job-details-jobs-unified-top-card__job-title, h1",
  company: ".job-details-jobs-unified-top-card__company-name, .jobs-unified-top-card__company-name",
  location: ".job-details-jobs-unified-top-card__primary-description-container, .jobs-unified-top-card__bullet",
  description: ".jobs-description__content, #job-details",
  easyApplyButton: "button:has-text('Easy Apply')",
  externalApplyButton: "button:has-text('Apply'), a:has-text('Apply')",
  nextStepButton: "button:has-text('Next'), button:has-text('Review')",
  submitButton: "button:has-text('Submit application')",
};

export const linkedin: JobSite = {
  id: "linkedin",

  async search(criteria: Criteria): Promise<JobListing[]> {
    const storageStatePath = process.env.LINKEDIN_STORAGE_STATE;
    requireLogin(storageStatePath);
    const { browser, context } = await openSession({ headless: true, storageStatePath });
    try {
      const page = await context.newPage();
      const listings: JobListing[] = [];
      for (const role of criteria.roles) {
        for (const location of criteria.locations) {
          const url = new URL(SEARCH_URL);
          url.searchParams.set("keywords", role);
          url.searchParams.set("location", location);
          if (criteria.remoteOnly) url.searchParams.set("f_WT", "2");
          await page.goto(url.toString(), { waitUntil: "domcontentloaded" });
          await politeDelay(2000, 4000);

          const cards = await page.locator(SELECTORS.jobCard).all();
          for (const card of cards) {
            const href = await card.getAttribute("href");
            const title = (await card.textContent())?.trim();
            if (!href || !title) continue;
            const cleanUrl = href.split("?")[0];
            const idMatch = cleanUrl.match(/\/jobs\/view\/(\d+)/);
            listings.push({
              site: "linkedin",
              externalId: idMatch?.[1] ?? cleanUrl,
              url: cleanUrl.startsWith("http") ? cleanUrl : `https://www.linkedin.com${cleanUrl}`,
              title,
              company: "",
              location,
            });
          }
        }
      }
      return dedupeByUrl(listings);
    } finally {
      await browser.close();
    }
  },

  async getDetail(listing: JobListing): Promise<JobDetail> {
    const storageStatePath = process.env.LINKEDIN_STORAGE_STATE;
    requireLogin(storageStatePath);
    const { browser, context } = await openSession({ headless: true, storageStatePath });
    try {
      const page = await context.newPage();
      await page.goto(listing.url, { waitUntil: "domcontentloaded" });
      await politeDelay(2000, 4000);

      const title =
        (await page.locator(SELECTORS.title).first().textContent().catch(() => null))?.trim() ||
        listing.title;
      const company =
        (await page.locator(SELECTORS.company).first().textContent().catch(() => null))?.trim() ||
        "";
      const descriptionText =
        (await page.locator(SELECTORS.description).first().innerText().catch(() => null)) ||
        (await page.locator("body").innerText());
      const isEasyApply = (await page.locator(SELECTORS.easyApplyButton).count()) > 0;

      return {
        ...listing,
        title,
        company,
        descriptionText: descriptionText.slice(0, 8000),
        applyMethod: isEasyApply ? "easy_apply" : "external",
      };
    } finally {
      await browser.close();
    }
  },

  async apply(job: JobDetail, coverLetter: string, profile: Profile): Promise<ApplyResult> {
    if (job.applyMethod === "external") {
      return {
        success: false,
        error: `This posting uses an external application form, not LinkedIn Easy Apply. Apply manually at ${job.url}`,
      };
    }
    const storageStatePath = process.env.LINKEDIN_STORAGE_STATE;
    requireLogin(storageStatePath);
    const { browser, context } = await openSession({ headless: false, storageStatePath });
    try {
      const page = await context.newPage();
      await page.goto(job.url, { waitUntil: "domcontentloaded" });
      await politeDelay(2000, 4000);

      const easyApply = page.locator(SELECTORS.easyApplyButton).first();
      if ((await easyApply.count()) === 0) {
        return { success: false, error: "Easy Apply button not found on the job page." };
      }
      await easyApply.click();
      await politeDelay(1500, 2500);

      const fileInput = page.locator("input[type=file]").first();
      if (await fileInput.count()) {
        await fileInput.setInputFiles(profile.cvPath);
      }
      const coverLetterField = page.locator("textarea").first();
      if (await coverLetterField.count()) {
        await coverLetterField.fill(coverLetter);
      }

      // LinkedIn's Easy Apply is a multi-step wizard whose steps vary a lot
      // by job (some ask screening questions, some don't). Deliberately not
      // walking through "Next" -> "Submit application" automatically here:
      // this needs to be verified step-by-step against real postings before
      // it's safe to let it click a final Submit unattended. Leave the
      // browser open for a human to finish and submit.
      return {
        success: false,
        error:
          "Easy Apply form opened and CV/cover letter attached where possible, but not submitted - the multi-step wizard is unverified. Review the open browser window, complete any screening questions, and submit manually. Once the step flow is confirmed for your target roles, extend src/sites/linkedin.ts to walk Next -> Submit automatically.",
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    } finally {
      await browser.close();
    }
  },
};

function requireLogin(storageStatePath: string | undefined): void {
  if (!storageStatePath) {
    throw new Error(
      "LINKEDIN_STORAGE_STATE is not set. Run `npm run login:linkedin` first to log in interactively and save a session.",
    );
  }
}

function dedupeByUrl(listings: JobListing[]): JobListing[] {
  const seen = new Set<string>();
  return listings.filter((l) => {
    if (seen.has(l.url)) return false;
    seen.add(l.url);
    return true;
  });
}
