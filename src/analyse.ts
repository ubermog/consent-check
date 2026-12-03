import { detectConsentTools } from "./cmp.js";
import { cookieHost, isHostOf, registrableDomain } from "./domain.js";
import { matchRule, matchTrackingCookie, type Category } from "./rules.js";

/** What the browser saw, before any analysis. Produced by collect.ts, or by hand in tests. */
export interface Observation {
  url: string;
  finalUrl?: string;
  status?: number;
  requestUrls: readonly string[];
  cookies: readonly { name: string; domain: string }[];
  error?: string;
}

export interface Finding {
  category: Category;
  name: string;
  hosts: string[];
}

export interface CookieFinding {
  name: string;
  domain: string;
  thirdParty: boolean;
  /** Vendor, if the name belongs to a known tracker. */
  tracker?: string;
}

export interface Report {
  url: string;
  finalUrl?: string;
  status?: number;
  error?: string;
  firstParty?: string;
  consentTools: string[];
  /** Requests that typically need consent, grouped by vendor. */
  findings: Finding[];
  /** Cookies present after the wait, before any interaction. */
  cookies: CookieFinding[];
  /** Third-party hosts that matched no rule (CDNs, own infrastructure, unknown vendors). */
  otherThirdParty: string[];
}

function parse(url: string): URL | undefined {
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
}

export function analyse(observation: Observation): Report {
  const base: Report = {
    url: observation.url,
    finalUrl: observation.finalUrl,
    status: observation.status,
    error: observation.error,
    consentTools: [],
    findings: [],
    cookies: [],
    otherThirdParty: []
  };

  const pageUrl = parse(observation.finalUrl ?? observation.url);
  if (!pageUrl) return base;

  const firstParty = registrableDomain(pageUrl.hostname);
  const requests = observation.requestUrls
    .map(parse)
    .filter((url): url is URL => url !== undefined && (url.protocol === "http:" || url.protocol === "https:"));

  const byVendor = new Map<string, Finding>();
  const other = new Set<string>();

  for (const url of requests) {
    if (isHostOf(url.hostname, firstParty)) continue;

    const rule = matchRule(url);
    if (!rule) {
      // The consent tool itself is reported under consentTools, not as an unknown third party.
      if (detectConsentTools([url]).length === 0) other.add(url.hostname);
      continue;
    }

    const key = `${rule.category}|${rule.name}`;
    const finding = byVendor.get(key) ?? { category: rule.category, name: rule.name, hosts: [] };
    if (!finding.hosts.includes(url.hostname)) finding.hosts.push(url.hostname);
    byVendor.set(key, finding);
  }

  const seenCookies = new Set<string>();
  const cookies: CookieFinding[] = [];
  for (const cookie of observation.cookies) {
    const domain = cookieHost(cookie.domain);
    const key = `${cookie.name}@${domain}`;
    if (seenCookies.has(key)) continue;
    seenCookies.add(key);

    const tracker = matchTrackingCookie(cookie.name);
    cookies.push({
      name: cookie.name,
      domain,
      thirdParty: !isHostOf(domain, firstParty),
      ...(tracker ? { tracker } : {})
    });
  }

  return {
    ...base,
    firstParty,
    consentTools: detectConsentTools(requests),
    findings: [...byVendor.values()]
      .map((finding) => ({ ...finding, hosts: finding.hosts.sort() }))
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)),
    cookies: cookies.sort((a, b) => a.domain.localeCompare(b.domain) || a.name.localeCompare(b.name)),
    otherThirdParty: [...other].sort()
  };
}

/**
 * A report "fails" if a consent-relevant request or a known tracking cookie happened before
 * consent. Other third-party cookies (e.g. a CDN's bot-protection cookie) are listed, not counted.
 */
export function hasIssues(report: Report): boolean {
  return report.findings.length > 0 || report.cookies.some((cookie) => cookie.tracker !== undefined);
}
