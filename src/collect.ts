import { chromium, type Browser, type Route } from "playwright";
import type { Observation } from "./analyse.js";

export type BrowserChannel = "chromium" | "msedge" | "chrome";

export interface CollectOptions {
  /** How long to keep listening after the load event, in ms. Tag managers fire late. */
  wait?: number;
  timeout?: number;
  locale?: string;
  /**
   * Answers every request instead of the network. Used by the integration test so it runs
   * offline and deterministically. Requests are still recorded.
   */
  intercept?: (route: Route) => Promise<void>;
}

/** Uses the bundled Chromium if installed, otherwise the system's Edge or Chrome. */
export async function launchBrowser(preferred?: BrowserChannel): Promise<Browser> {
  const attempts: BrowserChannel[] = preferred ? [preferred] : ["chromium", "msedge", "chrome"];
  const failures: string[] = [];

  for (const attempt of attempts) {
    try {
      return await chromium.launch(attempt === "chromium" ? {} : { channel: attempt });
    } catch (error) {
      failures.push(`${attempt}: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`);
    }
  }

  throw new Error(
    `Could not launch a Chromium browser.\n${failures.join("\n")}\n` +
      "Fix: run 'npx playwright install chromium' or install Edge/Chrome."
  );
}

/**
 * Visits the URL like a first-time visitor: fresh context, no stored state, no clicks.
 * Everything requested and every cookie set in that window happened before consent.
 */
export async function observe(browser: Browser, url: string, options: CollectOptions = {}): Promise<Observation> {
  const { wait = 5000, timeout = 30_000, locale = "de-DE", intercept } = options;
  const context = await browser.newContext({ locale, serviceWorkers: "block" });
  const requestUrls: string[] = [];

  try {
    const page = await context.newPage();
    page.on("request", (request) => requestUrls.push(request.url()));
    if (intercept) await context.route("**/*", intercept);

    const response = await page.goto(url, { waitUntil: "load", timeout });
    await page.waitForTimeout(wait);

    return {
      url,
      finalUrl: page.url(),
      status: response?.status(),
      requestUrls,
      cookies: (await context.cookies()).map(({ name, domain }) => ({ name, domain }))
    };
  } catch (error) {
    return {
      url,
      requestUrls,
      cookies: [],
      error: error instanceof Error ? error.message.split("\n")[0] : String(error)
    };
  } finally {
    await context.close();
  }
}
