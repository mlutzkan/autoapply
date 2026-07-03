import type { Criteria, Profile } from "../config.js";
import type { ApplyResult, JobSite } from "./types.js";
import type { JobDetail, JobListing } from "../types.js";
import { openSession, politeDelay } from "./browser.js";

// NOTE: dev.bg is unreachable from this sandbox's network policy, so these
// selectors were written from general knowledge of the site rather than a
// live DOM inspection, and WILL likely need small fixes on first real run.
// Run `npm run inspect -- https://dev.bg/company/jobs/` locally to dump the
// live page structure and correct the selectors below - they're kept in one
// place on purpose to make that a small diff.
const BASE_URL = "https://dev.bg";
const JOBS_URL = `${BASE_URL}/company/jobs/`;
const SELECTORS = {
  jobCard: "a.job-list-item, .job-list-item a, article a[href*='/job/']",
  title: ".title, h2, h3",
  company: ".company, .job-list-item-company",
  location: ".location, .job-list-item-location",
  description: ".job-description, article, main",
  applyButton: "a:has-text('Apply'), button:has-text('Apply'), a:has-text('Кандидатствай')",
};

export const devbg: JobSite = {
  id: "devbg",

  async search(criteria: Criteria): Promise<JobListing[]> {
    const { browser, context } = await openSession({ headless: true });
    try {
      const page = await context.newPage();
      await page.goto(JOBS_URL, { waitUntil: "domcontentloaded" });
      await politeDelay();

      const cards = await page.locator(SELECTORS.jobCard).all();
      const listings: JobListing[] = [];
      for (const card of cards) {
        const href = await card.getAttribute("href");
        if (!href) continue;
        const url = href.startsWith("http") ? href : `${BASE_URL}${href}`;
        const title = (await card.locator(SELECTORS.title).first().textContent().catch(() => null))
          ?.trim() || (await card.textContent())?.trim() || "";
        if (!title) continue;
        const matchesRole = criteria.roles.some((role) =>
          title.toLowerCase().includes(role.toLowerCase()),
        );
        if (!matchesRole) continue;
        listings.push({
          site: "devbg",
          externalId: url,
          url,
          title,
          company: "",
          location: "",
        });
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
      const company =
        (await page.locator(SELECTORS.company).first().textContent().catch(() => null))?.trim() ||
        listing.company;
      const location =
        (await page.locator(SELECTORS.location).first().textContent().catch(() => null))?.trim() ||
        listing.location;
      return {
        ...listing,
        company,
        location,
        descriptionText: descriptionText.slice(0, 8000),
        applyMethod: "site_form",
      };
    } finally {
      await browser.close();
    }
  },

  async apply(job: JobDetail, coverLetter: string, profile: Profile): Promise<ApplyResult> {
    const storageStatePath = process.env.DEVBG_STORAGE_STATE;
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
      const coverLetterField = page
        .locator("textarea, [contenteditable=true]")
        .first();
      if (await coverLetterField.count()) {
        await coverLetterField.fill(coverLetter);
      }

      // Deliberately not auto-clicking the final submit button yet: this
      // path is unverified against the live form, and a wrong click here
      // sends a real application. Leave the browser open (headless: false)
      // so a human can inspect and submit it. Once selectors are confirmed
      // working, add the submit click here.
      return {
        success: false,
        error:
          "Form filled but not submitted - devbg apply flow is unverified. Review the open browser window and submit manually, then adjust src/sites/devbg.ts to automate the final submit.",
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
