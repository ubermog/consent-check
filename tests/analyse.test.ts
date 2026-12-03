import { describe, expect, it } from "vitest";
import { analyse, hasIssues, type Observation } from "../src/analyse.js";
import { renderMarkdown, renderText } from "../src/render.js";

const observation = (overrides: Partial<Observation> = {}): Observation => ({
  url: "https://example.de/",
  finalUrl: "https://www.example.de/",
  status: 200,
  requestUrls: [],
  cookies: [],
  ...overrides
});

describe("analyse", () => {
  it("treats the site's own subdomains as first party", () => {
    const report = analyse(
      observation({ requestUrls: ["https://www.example.de/", "https://cdn.example.de/app.js", "https://static.example.de/a.css"] })
    );
    expect(report.firstParty).toBe("example.de");
    expect(report.findings).toEqual([]);
    expect(report.otherThirdParty).toEqual([]);
    expect(hasIssues(report)).toBe(false);
  });

  it("groups consent-relevant requests by vendor and de-duplicates hosts", () => {
    const report = analyse(
      observation({
        requestUrls: [
          "https://www.googletagmanager.com/gtm.js?id=GTM-1",
          "https://www.googletagmanager.com/gtag/js?id=G-1",
          "https://region1.google-analytics.com/g/collect",
          "https://fonts.googleapis.com/css2?family=Inter",
          "https://fonts.gstatic.com/s/inter.woff2"
        ]
      })
    );

    expect(report.findings).toEqual([
      { category: "analytics", name: "Google Analytics", hosts: ["region1.google-analytics.com"] },
      { category: "analytics", name: "Google Tag Manager", hosts: ["www.googletagmanager.com"] },
      { category: "fonts", name: "Google Fonts", hosts: ["fonts.googleapis.com", "fonts.gstatic.com"] }
    ]);
    expect(hasIssues(report)).toBe(true);
  });

  it("lists unclassified third parties separately and does not count them as issues", () => {
    const report = analyse(observation({ requestUrls: ["https://cdn.jsdelivr.net/npm/x.js"] }));
    expect(report.otherThirdParty).toEqual(["cdn.jsdelivr.net"]);
    expect(hasIssues(report)).toBe(false);
  });

  it("ignores non-http requests such as data: and blob: URLs", () => {
    const report = analyse(observation({ requestUrls: ["data:image/png;base64,AAAA", "blob:https://www.example.de/1"] }));
    expect(report.otherThirdParty).toEqual([]);
  });

  it("flags tracking cookies, but only lists other third-party cookies", () => {
    const report = analyse(
      observation({
        cookies: [
          { name: "_ga", domain: ".example.de" },
          { name: "_ga", domain: ".example.de" },
          { name: "PHPSESSID", domain: "www.example.de" },
          { name: "__cf_bm", domain: ".cdnjs.cloudflare.com" }
        ]
      })
    );

    expect(report.cookies).toEqual([
      { name: "__cf_bm", domain: "cdnjs.cloudflare.com", thirdParty: true },
      { name: "_ga", domain: "example.de", thirdParty: false, tracker: "Google Analytics" },
      { name: "PHPSESSID", domain: "www.example.de", thirdParty: false }
    ]);
    expect(hasIssues(report)).toBe(true);
    expect(hasIssues(analyse(observation({ cookies: [{ name: "__cf_bm", domain: ".cdnjs.cloudflare.com" }] })))).toBe(false);
  });

  it("follows redirects: the final host decides what is first party", () => {
    const report = analyse(
      observation({ url: "https://old-brand.de/", finalUrl: "https://www.new-brand.de/", requestUrls: ["https://cdn.new-brand.de/a.js"] })
    );
    expect(report.firstParty).toBe("new-brand.de");
    expect(report.otherThirdParty).toEqual([]);
  });

  it("passes load errors through without inventing findings", () => {
    const report = analyse({ url: "https://down.example/", requestUrls: [], cookies: [], error: "net::ERR_NAME_NOT_RESOLVED" });
    expect(report.error).toBe("net::ERR_NAME_NOT_RESOLVED");
    expect(report.findings).toEqual([]);
    expect(hasIssues(report)).toBe(false);
  });
});

describe("render", () => {
  it("prints a clean verdict for a clean site", () => {
    const text = renderText(analyse(observation()));
    expect(text).toContain("https://example.de/ → https://www.example.de/");
    expect(text).toContain("consent tool: none detected");
    expect(text).toContain("✓ nothing consent-relevant loaded before consent");
  });

  it("prints findings grouped by category", () => {
    const text = renderText(
      analyse(observation({ requestUrls: ["https://connect.facebook.net/fbevents.js"], cookies: [{ name: "_fbp", domain: ".example.de" }] }))
    );
    expect(text).toContain("✗ Social media");
    expect(text).toContain("Meta (Facebook) Pixel / SDK: connect.facebook.net");
    expect(text).toContain("_fbp (example.de, Meta Pixel)");
    expect(text).not.toContain("✓");
  });

  it("builds a Markdown table with escaped pipes", () => {
    const markdown = renderMarkdown([
      analyse(observation({ requestUrls: ["https://www.googletagmanager.com/gtm.js"] })),
      analyse({ url: "https://down.example/", requestUrls: [], cookies: [], error: "a | b" })
    ]);
    expect(markdown).toContain("| https://example.de/ | ✗ | none | Google Tag Manager |");
    expect(markdown).toContain("| https://down.example/ | error | – | a \\| b |");
  });
});
