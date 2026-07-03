import { existsSync } from "node:fs";
import { chromium, type Browser, type BrowserContext } from "playwright";

export interface SessionOptions {
  storageStatePath?: string;
  headless?: boolean;
}

/**
 * Opens a browser context, loading a previously saved storage state (cookies
 * + local storage) if one exists. Use `scripts/login-<site>.ts` to create
 * that storage state via a real interactive login - this project never
 * scripts a username/password login flow itself.
 */
export async function openSession(
  options: SessionOptions = {},
): Promise<{ browser: Browser; context: BrowserContext }> {
  const headless = options.headless ?? true;
  const browser = await chromium.launch({ headless });
  const storageState =
    options.storageStatePath && existsSync(options.storageStatePath)
      ? options.storageStatePath
      : undefined;
  const context = await browser.newContext({
    storageState,
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  });
  return { browser, context };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Small randomized delay to avoid hammering a site with back-to-back requests. */
export function politeDelay(minMs = 1500, maxMs = 3500): Promise<void> {
  return sleep(minMs + Math.random() * (maxMs - minMs));
}
