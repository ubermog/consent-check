/**
 * Two-label public suffixes that matter in practice for DACH/EU sites. This is deliberately not
 * the full Public Suffix List: a wrong answer here only moves a host between "first party" and
 * "other third party", never into a tracker category (that is decided by rules.ts).
 */
const MULTI_LABEL_SUFFIXES = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk",
  "co.at", "or.at", "gv.at", "ac.at",
  "com.au", "net.au", "org.au",
  "co.nz", "com.br", "co.jp", "com.tr", "com.cn", "co.za", "com.pl"
]);

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** `www.shop.example.co.uk` → `example.co.uk`. IPs and single labels come back unchanged. */
export function registrableDomain(host: string): string {
  const clean = host.toLowerCase().replace(/\.$/, "");
  if (IPV4.test(clean) || clean.includes(":") || !clean.includes(".")) return clean;

  const labels = clean.split(".");
  const lastTwo = labels.slice(-2).join(".");
  const take = MULTI_LABEL_SUFFIXES.has(lastTwo) ? 3 : 2;
  return labels.slice(-take).join(".");
}

/** True if `host` is `domain` itself or one of its subdomains. */
export function isHostOf(host: string, domain: string): boolean {
  const h = host.toLowerCase();
  const d = domain.toLowerCase();
  return h === d || h.endsWith(`.${d}`);
}

/** Cookie domains may start with a dot (`.example.com`). */
export function cookieHost(domain: string): string {
  return domain.replace(/^\./, "").toLowerCase();
}
