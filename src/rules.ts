import { isHostOf } from "./domain.js";

export type Category =
  | "analytics"
  | "advertising"
  | "social"
  | "marketing-automation"
  | "fonts"
  | "maps"
  | "video"
  | "captcha";

export interface Rule {
  /** Human-readable vendor or product name. */
  name: string;
  category: Category;
  /** Matches the host itself and all its subdomains. */
  hosts: readonly string[];
  /** Optional extra condition on the path, for hosts that also serve harmless things. */
  path?: RegExp;
}

/**
 * Requests that typically need consent in the EU (ePrivacy Art. 5(3) / TDDDG § 25, or because
 * they hand the visitor's IP address to a third party, as with Google Fonts).
 * Order matters: the first matching rule wins, so specific rules come before broad ones.
 */
export const RULES: readonly Rule[] = [
  { name: "Google reCAPTCHA", category: "captcha", hosts: ["google.com", "gstatic.com"], path: /\/recaptcha\// },
  { name: "Google reCAPTCHA", category: "captcha", hosts: ["recaptcha.net"] },
  { name: "hCaptcha", category: "captcha", hosts: ["hcaptcha.com"] },

  { name: "Google Analytics", category: "analytics", hosts: ["google-analytics.com", "analytics.google.com"] },
  { name: "Google Tag Manager", category: "analytics", hosts: ["googletagmanager.com"] },
  { name: "Hotjar", category: "analytics", hosts: ["hotjar.com", "hotjar.io"] },
  { name: "Microsoft Clarity", category: "analytics", hosts: ["clarity.ms"] },
  { name: "Matomo Cloud", category: "analytics", hosts: ["matomo.cloud"] },
  { name: "etracker", category: "analytics", hosts: ["etracker.com", "etracker.de"] },
  { name: "Mouseflow", category: "analytics", hosts: ["mouseflow.com"] },
  { name: "Adobe Experience Platform (Tags / Analytics)", category: "analytics", hosts: ["adobedtm.com", "omtrdc.net", "demdex.net", "2o7.net"] },

  { name: "Google Ads / DoubleClick", category: "advertising", hosts: ["doubleclick.net", "googleadservices.com", "googlesyndication.com", "adservice.google.com"] },
  { name: "Microsoft Advertising", category: "advertising", hosts: ["bat.bing.com"] },
  { name: "LinkedIn Insight", category: "advertising", hosts: ["ads.linkedin.com", "px.ads.linkedin.com", "snap.licdn.com"] },
  { name: "TikTok Pixel", category: "advertising", hosts: ["analytics.tiktok.com"] },
  { name: "Criteo", category: "advertising", hosts: ["criteo.com", "criteo.net"] },
  { name: "Taboola", category: "advertising", hosts: ["taboola.com"] },
  { name: "Outbrain", category: "advertising", hosts: ["outbrain.com"] },

  { name: "Meta (Facebook) Pixel / SDK", category: "social", hosts: ["facebook.net", "facebook.com"] },
  { name: "LinkedIn", category: "social", hosts: ["linkedin.com", "licdn.com"] },
  { name: "TikTok", category: "social", hosts: ["tiktok.com"] },
  { name: "X / Twitter", category: "social", hosts: ["twitter.com", "twimg.com", "x.com"] },
  { name: "Pinterest", category: "social", hosts: ["pinterest.com", "pinimg.com"] },
  { name: "Instagram", category: "social", hosts: ["instagram.com", "cdninstagram.com"] },

  { name: "HubSpot", category: "marketing-automation", hosts: ["hs-scripts.com", "hs-analytics.net", "hscollectedforms.net", "hsadspixel.net", "hubspot.com", "hsforms.net"] },
  { name: "Mailchimp", category: "marketing-automation", hosts: ["list-manage.com", "chimpstatic.com"] },

  { name: "Google Fonts", category: "fonts", hosts: ["fonts.googleapis.com", "fonts.gstatic.com"] },
  { name: "Adobe Fonts", category: "fonts", hosts: ["use.typekit.net", "p.typekit.net"] },

  { name: "Google Maps", category: "maps", hosts: ["maps.googleapis.com", "maps.gstatic.com"] },
  { name: "Google Maps", category: "maps", hosts: ["google.com"], path: /^\/maps/ },
  { name: "Mapbox", category: "maps", hosts: ["api.mapbox.com"] },

  { name: "YouTube", category: "video", hosts: ["youtube.com", "ytimg.com", "youtube-nocookie.com", "googlevideo.com"] },
  { name: "Vimeo", category: "video", hosts: ["vimeo.com", "vimeocdn.com"] }
];

export function matchRule(url: URL, rules: readonly Rule[] = RULES): Rule | undefined {
  return rules.find(
    (rule) => rule.hosts.some((host) => isHostOf(url.hostname, host)) && (!rule.path || rule.path.test(url.pathname))
  );
}

/** Cookie names set by common trackers. Prefix match where the vendor appends an ID. */
const TRACKING_COOKIES: readonly { pattern: RegExp; name: string }[] = [
  { pattern: /^_ga(_|$)/, name: "Google Analytics" },
  { pattern: /^_gid$/, name: "Google Analytics" },
  { pattern: /^_gat/, name: "Google Analytics" },
  { pattern: /^_gcl_/, name: "Google Ads" },
  { pattern: /^(IDE|test_cookie|DSID)$/, name: "Google Ads / DoubleClick" },
  { pattern: /^_fbp$|^_fbc$|^fr$/, name: "Meta Pixel" },
  { pattern: /^_hj/, name: "Hotjar" },
  { pattern: /^_cl(ck|sk)$|^MUID$/, name: "Microsoft Clarity / Ads" },
  { pattern: /^_uet/, name: "Microsoft Advertising" },
  { pattern: /^(hubspotutk|__hstc|__hssc|__hssrc)$/, name: "HubSpot" },
  { pattern: /^(li_sugr|bcookie|lidc|UserMatchHistory|AnalyticsSyncHistory)$/, name: "LinkedIn" },
  { pattern: /^_ttp$/, name: "TikTok" },
  { pattern: /^_pin_unauth$/, name: "Pinterest" },
  { pattern: /^_pk_(id|ses)/, name: "Matomo" }
];

export function matchTrackingCookie(cookieName: string): string | undefined {
  return TRACKING_COOKIES.find((entry) => entry.pattern.test(cookieName))?.name;
}
