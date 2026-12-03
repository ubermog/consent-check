/**
 * Consent management platforms (cookie banners), recognised by the scripts they load.
 * Self-hosted WordPress plugins are recognised by their plugin path on the site's own host.
 */
const SIGNATURES: readonly { name: string; test: (url: URL) => boolean }[] = [
  { name: "Cookiebot", test: (u) => /(^|\.)cookiebot\.(com|eu)$/.test(u.hostname) },
  { name: "Usercentrics", test: (u) => /(^|\.)usercentrics\.eu$/.test(u.hostname) },
  { name: "OneTrust", test: (u) => /(^|\.)(cookielaw\.org|onetrust\.com)$/.test(u.hostname) },
  { name: "consentmanager", test: (u) => /(^|\.)consentmanager\.(net|de)$/.test(u.hostname) },
  { name: "CCM19", test: (u) => /(^|\.)ccm19\.de$/.test(u.hostname) || /\/ccm19\//.test(u.pathname) },
  { name: "Sourcepoint", test: (u) => /(^|\.)(privacy-mgmt\.com|sourcepoint\.com|sp-prod\.net)$/.test(u.hostname) || /\/wrapperMessagingWithoutDetection\.js$/.test(u.pathname) },
  { name: "Didomi", test: (u) => /(^|\.)privacy-center\.org$/.test(u.hostname) },
  { name: "iubenda", test: (u) => /(^|\.)iubenda\.com$/.test(u.hostname) },
  { name: "Cookie Script", test: (u) => /(^|\.)cookie-script\.com$/.test(u.hostname) },
  { name: "HubSpot cookie banner", test: (u) => /(^|\.)hs-banner\.com$/.test(u.hostname) },
  { name: "Borlabs Cookie", test: (u) => /\/borlabs-cookie\//.test(u.pathname) },
  { name: "Complianz", test: (u) => /\/complianz-gdpr(-premium)?\//.test(u.pathname) },
  { name: "Real Cookie Banner", test: (u) => /\/real-cookie-banner(-pro)?\//.test(u.pathname) },
  { name: "Klaro", test: (u) => /\/klaro(\.min)?\.js$/.test(u.pathname) || /(^|\.)kiprotect\.com$/.test(u.hostname) }
];

export function detectConsentTools(urls: readonly URL[]): string[] {
  const found = new Set<string>();
  for (const url of urls) {
    for (const signature of SIGNATURES) {
      if (signature.test(url)) found.add(signature.name);
    }
  }
  return [...found].sort();
}
