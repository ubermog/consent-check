import { describe, expect, it } from "vitest";
import { cookieHost, isHostOf, registrableDomain } from "../src/domain.js";

describe("registrableDomain", () => {
  it("strips subdomains down to the registrable domain", () => {
    expect(registrableDomain("www.shop.example.de")).toBe("example.de");
  });

  it("keeps three labels for known two-label suffixes", () => {
    expect(registrableDomain("www.example.co.uk")).toBe("example.co.uk");
    expect(registrableDomain("shop.example.co.at")).toBe("example.co.at");
  });

  it("normalises case and a trailing dot", () => {
    expect(registrableDomain("WWW.Example.DE.")).toBe("example.de");
  });

  it("returns IPs, IPv6 and single labels unchanged", () => {
    expect(registrableDomain("127.0.0.1")).toBe("127.0.0.1");
    expect(registrableDomain("[::1]")).toBe("[::1]");
    expect(registrableDomain("localhost")).toBe("localhost");
  });
});

describe("isHostOf", () => {
  it("matches the domain itself and its subdomains", () => {
    expect(isHostOf("example.de", "example.de")).toBe(true);
    expect(isHostOf("cdn.example.de", "example.de")).toBe(true);
  });

  it("does not match look-alike domains", () => {
    expect(isHostOf("badexample.de", "example.de")).toBe(false);
    expect(isHostOf("example.de.evil.com", "example.de")).toBe(false);
  });
});

describe("cookieHost", () => {
  it("drops the leading dot of domain cookies", () => {
    expect(cookieHost(".Example.de")).toBe("example.de");
  });
});
