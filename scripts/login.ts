import path from "node:path";
import { chromium } from "playwright";

// Interactive login helper: opens a real, visible browser window so you can
// log in yourself (including any 2FA/CAPTCHA), then saves the resulting
// session (cookies + local storage) to disk for the site adapters to reuse.
// This project never scripts your password through code - by design, since
// scripted credential login is what gets automation flagged as a bot.
//
// Usage:
//   npm run login -- linkedin
//   npm run login -- jobsbg
//   npm run login -- devbg

const SITES: Record<string, { url: string; outFile: string }> = {
  linkedin: { url: "https://www.linkedin.com/login", outFile: "linkedin-storage-state.json" },
  jobsbg: { url: "https://www.jobs.bg/", outFile: "jobsbg-storage-state.json" },
  devbg: { url: "https://dev.bg/", outFile: "devbg-storage-state.json" },
};

async function main() {
  const site = process.argv[2];
  if (!site || !SITES[site]) {
    console.error(`Usage: npm run login -- <${Object.keys(SITES).join("|")}>`);
    process.exit(1);
  }
  const { url, outFile } = SITES[site];
  const outPath = path.resolve(process.cwd(), "data", outFile);

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(url);

  console.log(`Log in to ${site} in the opened browser window.`);
  console.log("Once you're fully logged in and see your normal home/feed page, come back here and press Enter.");
  await waitForEnter();

  await context.storageState({ path: outPath });
  console.log(`Saved session to ${outPath}`);
  console.log(`Set ${site.toUpperCase()}_STORAGE_STATE=${outPath} in your .env (already the default in .env.example).`);

  await browser.close();
}

function waitForEnter(): Promise<void> {
  return new Promise((resolve) => {
    process.stdin.resume();
    process.stdin.once("data", () => {
      process.stdin.pause();
      resolve();
    });
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
