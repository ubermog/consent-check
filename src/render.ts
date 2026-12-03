import { hasIssues, type Report } from "./analyse.js";
import type { Category } from "./rules.js";

const LABEL: Record<Category, string> = {
  analytics: "Analytics",
  advertising: "Advertising",
  social: "Social media",
  "marketing-automation": "Marketing automation",
  fonts: "Web fonts (IP address to third party)",
  maps: "Maps",
  video: "Video embeds",
  captcha: "Captcha"
};

export function renderText(report: Report): string {
  const lines: string[] = [];
  const target = report.finalUrl && report.finalUrl !== report.url ? `${report.url} → ${report.finalUrl}` : report.url;
  lines.push(target);

  if (report.error) {
    lines.push(`  error: ${report.error}`, "");
    return lines.join("\n");
  }

  lines.push(`  HTTP ${report.status ?? "?"} · consent tool: ${report.consentTools.join(", ") || "none detected"}`);

  if (!hasIssues(report)) {
    lines.push("  ✓ nothing consent-relevant loaded before consent");
  }

  const categories = [...new Set(report.findings.map((finding) => finding.category))];
  for (const category of categories) {
    lines.push(`  ✗ ${LABEL[category]}`);
    for (const finding of report.findings.filter((f) => f.category === category)) {
      lines.push(`      ${finding.name}: ${finding.hosts.join(", ")}`);
    }
  }

  const trackingCookies = report.cookies.filter((cookie) => cookie.tracker);
  if (trackingCookies.length > 0) {
    lines.push("  ✗ Tracking cookies before consent");
    for (const cookie of trackingCookies) {
      lines.push(`      ${cookie.name} (${cookie.domain}, ${cookie.tracker})`);
    }
  }

  const otherThirdPartyCookies = report.cookies.filter((cookie) => cookie.thirdParty && !cookie.tracker);
  if (otherThirdPartyCookies.length > 0) {
    lines.push(
      `  · other third-party cookies: ${otherThirdPartyCookies.map((c) => `${c.name} (${c.domain})`).join(", ")}`
    );
  }

  if (report.otherThirdParty.length > 0) {
    lines.push(`  · other third-party hosts (not classified): ${report.otherThirdParty.join(", ")}`);
  }

  lines.push("");
  return lines.join("\n");
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|");
}

/** One row per site, for pasting into an issue or a spreadsheet. */
export function renderMarkdown(reports: readonly Report[]): string {
  const rows = reports.map((report) => {
    if (report.error) return `| ${cell(report.url)} | error | – | ${cell(report.error)} |`;
    const vendors = report.findings.map((f) => f.name);
    const cookies = report.cookies.filter((c) => c.tracker).map((c) => c.name);
    const issues = [...vendors, ...cookies.map((name) => `cookie ${name}`)].join(", ") || "–";
    return `| ${cell(report.url)} | ${hasIssues(report) ? "✗" : "✓"} | ${cell(report.consentTools.join(", ") || "none")} | ${cell(issues)} |`;
  });

  return ["| Site | Clean | Consent tool | Loaded before consent |", "|---|---|---|---|", ...rows, ""].join("\n");
}
