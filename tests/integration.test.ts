import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser } from "playwright";
import { analyse, hasIssues } from "../src/analyse.js";
import { launchBrowser, observe } from "../src/collect.js";

// Opt-in: needs a Chromium-based browser. Runs fully offline: every request is answered locally.
const enabled = process.env.CONSENT_CHECK_E2E === "1";

describe.runIf(enabled)("observe (real browser, offline)", () => {
  let browser: Browser;
  let html: string;

  beforeAll(async () => {
    browser = await launchBrowser();
    html = await readFile(fileURLToPath(new URL("./fixtures/leaky-shop.html", import.meta.url)), "utf8");
  });

  afterAll(async () => {
    await browser?.close();
  });

  it("records what a first-time visitor's browser loads before consent", async () => {
    const observation = await observe(browser, "https://shop.example/", {
      wait: 300,
      intercept: async (route) => {
        const url = new URL(route.request().url());
        if (url.hostname === "shop.example" && url.pathname === "/") {
          await route.fulfill({ status: 200, contentType: "text/html", body: html });
        } else {
          await route.fulfill({ status: 200, body: "" });
        }
      }
    });

    expect(observation.error).toBeUndefined();
    const report = analyse(observation);

    expect(report.status).toBe(200);
    expect(report.consentTools).toEqual(["Cookiebot"]);
    expect(report.findings.map((finding) => finding.name)).toEqual(["Google Tag Manager", "Google Fonts"]);
    expect(report.cookies.find((cookie) => cookie.name === "_ga")?.tracker).toBe("Google Analytics");
    expect(report.cookies.find((cookie) => cookie.name === "session")?.tracker).toBeUndefined();
    expect(report.otherThirdParty).toContain("cdn.jsdelivr.net");
    expect(report.otherThirdParty).not.toContain("consent.cookiebot.com");
    expect(hasIssues(report)).toBe(true);
  }, 30_000);
});
