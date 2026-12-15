import { describe, expect, it } from "vitest";
import { extractJobPage, htmlToText, isPublicIp, looksBlocked, validateJobUrl } from "../supabase/functions/_shared/jobpage";

describe("validateJobUrl", () => {
  it("accepts normal public https and http links", () => {
    expect(validateJobUrl("https://careers.example.co.za/jobs/12").ok).toBe(true);
    expect(validateJobUrl("http://example.com/job").ok).toBe(true);
  });
  it("rejects bad schemes, credentials, odd ports and non-URLs", () => {
    for (const u of ["ftp://example.com/x", "file:///etc/passwd", "javascript:alert(1)", "https://user:pw@example.com/", "https://example.com:8080/", "not a url"]) {
      expect(validateJobUrl(u).ok, u).toBe(false);
    }
  });
  it("rejects IP literals and internal host names", () => {
    for (const u of ["http://127.0.0.1/", "http://169.254.169.254/latest/meta-data", "http://[::1]/", "http://localhost/", "http://intranet/", "https://printer.local/", "http://10.0.0.5/"]) {
      expect(validateJobUrl(u).ok, u).toBe(false);
    }
  });
  it("refuses login-gated sites with a paste-the-text message", () => {
    const r = validateJobUrl("https://www.linkedin.com/jobs/view/123");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/paste/i);
  });
});

describe("isPublicIp", () => {
  it("allows public addresses", () => {
    for (const ip of ["8.8.8.8", "1.1.1.1", "104.16.0.1", "2606:4700:4700::1111"]) expect(isPublicIp(ip), ip).toBe(true);
  });
  it("blocks private, loopback, link-local and reserved addresses", () => {
    for (const ip of ["10.1.2.3", "127.0.0.1", "172.16.0.1", "172.31.255.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "::", "fc00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "2001:db8::1", "999.1.1.1", "garbage"]) {
      expect(isPublicIp(ip), ip).toBe(false);
    }
  });
});

describe("looksBlocked", () => {
  it("flags auth errors and short captcha pages, not normal pages", () => {
    expect(looksBlocked(403, "x")).toBe(true);
    expect(looksBlocked(200, "Please verify you are human")).toBe(true);
    expect(looksBlocked(200, "Great job. ".repeat(300) + " captcha")).toBe(false);
  });
});

describe("htmlToText", () => {
  it("keeps line breaks, list items and entities; drops scripts and nav", () => {
    const t = htmlToText("<nav>Menu</nav><h1>Intern &amp; Trainee</h1><script>evil()</script><ul><li>React</li><li>SQL</li></ul><p>Apply by 1 Feb</p>");
    expect(t).toContain("Intern & Trainee");
    expect(t).toContain("- React");
    expect(t).toContain("- SQL");
    expect(t).not.toContain("evil");
    expect(t).not.toContain("Menu");
  });
});

describe("extractJobPage", () => {
  const long = "Responsibilities include supporting users, troubleshooting hardware and maintaining records. ".repeat(3);
  it("reads a JobPosting from JSON-LD, including inside @graph", () => {
    const ld = { "@graph": [{ "@type": "WebSite" }, { "@type": "JobPosting", title: "IT Intern", hiringOrganization: { name: "Acme" }, description: `<p>${long}</p>`, validThrough: "2027-02-01", jobLocation: { address: { addressLocality: "Johannesburg", addressCountry: "ZA" } } }] };
    const r = extractJobPage(`<html><head><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body></body></html>`);
    expect(r.source).toBe("json-ld");
    expect(r.title).toBe("IT Intern");
    expect(r.company).toBe("Acme");
    expect(r.location).toBe("Johannesburg, ZA");
    expect(r.closing).toBe("2027-02-01");
    expect(r.description).toContain("troubleshooting hardware");
  });
  it("falls back to page text and title tags, ignoring broken JSON-LD", () => {
    const r = extractJobPage(`<html><head><title>Junior Dev | Co</title><meta property="og:site_name" content="Co Careers"><script type="application/ld+json">{bad</script></head><body><main><h1>Junior Dev</h1><p>${long}</p></main></body></html>`);
    expect(r.source).toBe("page");
    expect(r.title).toBe("Junior Dev | Co");
    expect(r.company).toBe("Co Careers");
    expect(r.description).toContain("maintaining records");
  });
});
