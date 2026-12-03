import { describe, expect, it } from "vitest";
import { detectConsentTools } from "../src/cmp.js";
import { matchRule, matchTrackingCookie } from "../src/rules.js";

const rule = (url: string) => {
  const match = matchRule(new URL(url));
  return match ? `${match.category}:${match.name}` : undefined;
};

describe("matchRule", () => {
  it("classifies common trackers by host", () => {
    expect(rule("https://www.googletagmanager.com/gtm.js?id=GTM-X")).toBe("analytics:Google Tag Manager");
    expect(rule("https://region1.google-analytics.com/g/collect")).toBe("analytics:Google Analytics");
    expect(rule("https://connect.facebook.net/en_US/fbevents.js")).toBe("social:Meta (Facebook) Pixel / SDK");
    expect(rule("https://js.hs-scripts.com/123.js")).toBe("marketing-automation:HubSpot");
    expect(rule("https://assets.adobedtm.com/launch-123.min.js")).toBe("analytics:Adobe Experience Platform (Tags / Analytics)");
  });

  it("puts specific rules before broad ones", () => {
    expect(rule("https://px.ads.linkedin.com/collect")).toBe("advertising:LinkedIn Insight");
    expect(rule("https://www.linkedin.com/embed")).toBe("social:LinkedIn");
  });

  it("uses the path where a host also serves harmless things", () => {
    expect(rule("https://www.google.com/recaptcha/api.js")).toBe("captcha:Google reCAPTCHA");
    expect(rule("https://www.google.com/maps/embed?pb=1")).toBe("maps:Google Maps");
    expect(rule("https://www.google.com/search?q=x")).toBeUndefined();
  });

  it("flags Google Fonts, which hands the visitor's IP to Google", () => {
    expect(rule("https://fonts.googleapis.com/css2?family=Inter")).toBe("fonts:Google Fonts");
    expect(rule("https://fonts.gstatic.com/s/inter/v1.woff2")).toBe("fonts:Google Fonts");
  });

  it("does not match look-alike hosts", () => {
    expect(rule("https://notfacebook.net/x.js")).toBeUndefined();
    expect(rule("https://cdn.jsdelivr.net/npm/x")).toBeUndefined();
  });
});

describe("matchTrackingCookie", () => {
  it("recognises vendor cookies including suffixed IDs", () => {
    expect(matchTrackingCookie("_ga")).toBe("Google Analytics");
    expect(matchTrackingCookie("_ga_ABC123")).toBe("Google Analytics");
    expect(matchTrackingCookie("_fbp")).toBe("Meta Pixel");
    expect(matchTrackingCookie("hubspotutk")).toBe("HubSpot");
  });

  it("ignores functional cookies", () => {
    expect(matchTrackingCookie("PHPSESSID")).toBeUndefined();
    expect(matchTrackingCookie("__cf_bm")).toBeUndefined();
    expect(matchTrackingCookie("_gallery")).toBeUndefined();
  });
});

describe("detectConsentTools", () => {
  it("recognises hosted and self-hosted consent tools", () => {
    const urls = [
      "https://consent.cookiebot.com/uc.js",
      "https://cdn.privacy-mgmt.com/unified/wrapperMessagingWithoutDetection.js",
      "https://example.de/wp-content/plugins/borlabs-cookie/assets/borlabs.js",
      "https://example.de/app.js"
    ].map((u) => new URL(u));
    expect(detectConsentTools(urls)).toEqual(["Borlabs Cookie", "Cookiebot", "Sourcepoint"]);
  });

  it("returns nothing for a site without a known consent tool", () => {
    expect(detectConsentTools([new URL("https://example.de/")])).toEqual([]);
  });
});
