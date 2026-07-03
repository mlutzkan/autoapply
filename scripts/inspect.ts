import { chromium } from "playwright";

// Debug helper for fixing site selectors: loads a URL in a real browser and
// prints a summary of repeated element structures (candidate "job card"
// containers) plus all links matching common job-URL patterns. Run this
// against a live site to figure out correct selectors for src/sites/*.ts.
//
// Usage: npm run inspect -- https://dev.bg/company/jobs/

async function main() {
  const url = process.argv[2];
  if (!url) {
    console.error("Usage: npm run inspect -- <url>");
    process.exit(1);
  }

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded" });

  const links = await page.$$eval("a[href]", (as) =>
    as
      .map((a) => ({ href: a.getAttribute("href") || "", text: a.textContent?.trim().slice(0, 80) || "" }))
      .filter((l) => /job|ad_view|vacan/i.test(l.href) && l.text),
  );
  console.log(`\n=== Links matching job/ad/vacancy patterns (${links.length}) ===`);
  for (const link of links.slice(0, 40)) {
    console.log(`${link.href}  ::  ${link.text}`);
  }

  const classCounts = await page.$$eval("[class]", (els) => {
    const counts: Record<string, number> = {};
    for (const el of els) {
      const cls = el.getAttribute("class") || "";
      counts[cls] = (counts[cls] || 0) + 1;
    }
    return Object.entries(counts)
      .filter(([, count]) => count >= 3)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30);
  });
  console.log(`\n=== Repeated class names (likely job card containers) ===`);
  for (const [cls, count] of classCounts) {
    console.log(`${count}x  ${cls}`);
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
