# consent-check

**What does a website load before the visitor has said yes?**

`consent-check` opens a site like a first-time visitor (fresh browser profile, no clicks, no stored
consent) and records every request and cookie in the first seconds. It then reports what typically
needs consent in the EU: analytics, ad pixels, social embeds, marketing automation, Google Fonts,
maps, video embeds and captchas. It also tells you which consent tool the site uses.

```
$ npm run check-site -- www.spiegel.de reydt.com

https://www.spiegel.de/
  HTTP 200 · consent tool: Sourcepoint
  ✗ Analytics
      Adobe Experience Platform (Tags / Analytics): assets.adobedtm.com
  · other third-party hosts (not classified): assets-jpcust.jwpsrv.com, cdn.jwplayer.com, tisoomi.com

https://reydt.com/
  HTTP 200 · consent tool: none detected
  ✓ nothing consent-relevant loaded before consent

2 site(s) checked · 1 with findings · 0 failed to load
```

> **A technical observation, not legal advice.** A request before consent is not automatically a
> violation (a tag manager may load and then wait for consent), and a clean result does not prove
> compliance. Treat findings as the place to start looking.

## Why I built it

I use it to check websites I am responsible for, and before I talk to a company about its website.
A tag manager or Google Fonts that loads before the banner is one of the most common problems in
DACH websites (ePrivacy Art. 5(3), TDDDG § 25, and for Google Fonts the ruling of the
LG München I of 20 January 2022, 3 O 17493/20). It started as a short script and became this tool
once I needed it to be reliable.

## Usage

```bash
npm install
npm run check-site -- example.de shop.example.de
npm run check-site -- --file sites.txt --markdown report.md --json report.json
```

| Option | Effect |
|--------|--------|
| `--file <path>` | read URLs from a file (one per line, `#` for comments) |
| `--wait <ms>` | keep listening after the load event (default 5000; tag managers fire late) |
| `--timeout <ms>` | page load timeout (default 30000) |
| `--browser <name>` | `chromium` \| `msedge` \| `chrome` |
| `--json <path>` | write the full reports as JSON |
| `--markdown <path>` | write one table row per site |
| `--strict` | exit code 1 if any site has findings, for CI |

**Browser:** uses Playwright's bundled Chromium if present, otherwise the installed Edge or Chrome.

### In CI

Run it against your preview deployment and fail the build when somebody adds a tracker without
wiring it to the consent tool:

```yaml
- run: npx playwright install --with-deps chromium
- run: npm run check-site -- --strict "$PREVIEW_URL"
```

## What counts as a finding

- **Requests** to known vendors, matched by host (and by path where a host also serves harmless
  things, e.g. `google.com/recaptcha/` versus `google.com/search`). The rules are in
  [`src/rules.ts`](src/rules.ts): readable, ordered from specific to broad, first match wins.
- **Tracking cookies** recognised by name (`_ga`, `_fbp`, `hubspotutk`, …), whether first- or
  third-party.
- Not counted, but listed: **other third-party hosts** (CDNs, your own infrastructure, unknown
  vendors) and **other third-party cookies** (e.g. a CDN's bot protection). An unknown host is a
  reason to look, not a verdict.

The first party is the registrable domain of the page **after redirects**, so `cdn.example.de` is
first party for `www.example.de`.

## Limits

- One page per URL. Trackers that only load on scroll or on other pages are not seen.
- No full Public Suffix List: only the common two-label suffixes (`co.uk`, `co.at`, …) are known.
  A miss can move a host between "first party" and "other third party", never into a finding.
- Server-side tracking and first-party proxies (e.g. a GTM server container on your own domain)
  are invisible from the browser by design.
- Consent tools are recognised by their scripts. A custom banner shows up as "none detected".

## Development

```bash
npm test                       # unit tests, no browser needed
npm run typecheck              # tsc --noEmit, strict
CONSENT_CHECK_E2E=1 npm test   # + real-browser test, fully offline
```

The browser test serves a fixture page through Playwright request interception, so it needs no
network and gives the same result every time.

```
src/
  cli.ts       arguments, output files, exit code
  collect.ts   browser launch and the first-visit observation
  analyse.ts   turns raw requests and cookies into a report
  rules.ts     vendor rules and tracking cookie names
  cmp.ts       consent tool signatures
  domain.ts    registrable domain and host matching
  render.ts    text and Markdown output
```

## Licence

MIT
