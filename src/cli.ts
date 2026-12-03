#!/usr/bin/env tsx
import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { analyse, hasIssues, type Report } from "./analyse.js";
import { launchBrowser, observe, type BrowserChannel } from "./collect.js";
import { renderMarkdown, renderText } from "./render.js";

const USAGE = `
consent-check — what does a website load before the visitor has consented?

  npm run check-site -- <url…> [options]

Options
  --file <path>      read URLs from a file (one per line, # for comments)
  --wait <ms>        keep listening after the load event (default: 5000)
  --timeout <ms>     page load timeout (default: 30000)
  --browser <name>   chromium | msedge | chrome (default: first one that launches)
  --json <path>      also write the full reports as JSON
  --markdown <path>  also write a one-line-per-site Markdown table
  --strict           exit with code 1 if any site loads consent-relevant things
  --help

This is a technical observation, not legal advice.
`.trim();

function fail(message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

function toNumber(value: string | undefined, flag: string): number | undefined {
  if (value === undefined) return undefined;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) fail(`${flag} expects a non-negative number.`);
  return number;
}

function normaliseUrl(input: string): string {
  const withScheme = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  try {
    return new URL(withScheme).href;
  } catch {
    return fail(`Not a valid URL: ${input}`);
  }
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      file: { type: "string" },
      wait: { type: "string" },
      timeout: { type: "string" },
      browser: { type: "string" },
      json: { type: "string" },
      markdown: { type: "string" },
      strict: { type: "boolean", default: false },
      help: { type: "boolean", default: false }
    }
  });

  if (values.help) {
    process.stdout.write(`${USAGE}\n`);
    return;
  }

  const fromFile = values.file
    ? (await readFile(values.file, "utf8"))
        .split(/\r?\n/)
        .map((line) => line.replace(/#.*/, "").trim())
        .filter(Boolean)
    : [];
  const urls = [...positionals, ...fromFile].map(normaliseUrl);
  if (urls.length === 0) fail(USAGE);

  if (values.browser !== undefined && !["chromium", "msedge", "chrome"].includes(values.browser)) {
    fail(`Unknown browser: ${values.browser}`);
  }

  const wait = toNumber(values.wait, "--wait");
  const timeout = toNumber(values.timeout, "--timeout");
  const browser = await launchBrowser(values.browser as BrowserChannel | undefined);
  const reports: Report[] = [];

  try {
    for (const url of urls) {
      const report = analyse(await observe(browser, url, { wait, timeout }));
      reports.push(report);
      process.stdout.write(`${renderText(report)}\n`);
    }
  } finally {
    await browser.close();
  }

  if (values.json) await writeFile(values.json, `${JSON.stringify(reports, null, 2)}\n`, "utf8");
  if (values.markdown) await writeFile(values.markdown, renderMarkdown(reports), "utf8");

  const flagged = reports.filter(hasIssues).length;
  const failed = reports.filter((report) => report.error).length;
  process.stdout.write(`${reports.length} site(s) checked · ${flagged} with findings · ${failed} failed to load\n`);

  if (values.strict && flagged > 0) process.exitCode = 1;
}

main().catch((error: unknown) => fail(error instanceof Error ? error.message : String(error)));
