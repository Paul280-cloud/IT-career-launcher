import { describe, expect, it } from "vitest";
import { byCategory, byCv, byMonth, conversion, isInvited, isSubmitted, responseStats, wilson, type AnalyticsApp } from "../src/lib/analytics";
import { detectCategory, jobCategoryOf } from "../src/lib/jobCategory";
import { buildUpdate, summarise } from "../src/lib/applications";

const app = (over: Partial<AnalyticsApp> = {}): AnalyticsApp => ({
  status: "applied", reached_interview: false, applied_at: "2026-12-01", cv_id: "cv1", category: "Software development", ...over,
});

describe("submitted and invited", () => {
  it("does not count saved applications, or withdrawn ones that were never sent", () => {
    expect(isSubmitted(app({ status: "saved", applied_at: null }))).toBe(false);
    expect(isSubmitted(app({ status: "withdrawn", applied_at: null }))).toBe(false);
    expect(isSubmitted(app({ status: "withdrawn", applied_at: "2026-12-01" }))).toBe(true);
    expect(isSubmitted(app({ status: "rejected" }))).toBe(true);
  });
  it("counts an interview even if the application was later rejected", () => {
    expect(isInvited(app({ status: "rejected", reached_interview: true }))).toBe(true);
    expect(isInvited(app({ status: "interviewing" }))).toBe(true);
    expect(isInvited(app({ status: "applied" }))).toBe(false);
  });
});

describe("conversion", () => {
  it("is invitations divided by submitted times 100, from real rows only", () => {
    const c = conversion([app(), app({ status: "interviewing" }), app({ status: "rejected", reached_interview: true }), app({ status: "saved", applied_at: null })]);
    expect(c.submitted).toBe(3);
    expect(c.invited).toBe(2);
    expect(c.rate).toBe(67);
    expect(c.enoughData).toBe(false);
  });
  it("has no rate when nothing was submitted, and flags enough data at 10", () => {
    expect(conversion([]).rate).toBeNull();
    expect(conversion(Array.from({ length: 10 }, () => app())).enoughData).toBe(true);
  });
});

describe("wilson interval", () => {
  it("is wide for small samples and narrower for large ones", () => {
    const small = wilson(1, 3)!;
    const large = wilson(10, 30)!;
    expect(small.high - small.low).toBeGreaterThan(large.high - large.low);
    expect(small.low).toBeGreaterThanOrEqual(0);
    expect(wilson(0, 0)).toBeNull();
    expect(wilson(5, 5)!.high).toBe(100);
  });
});

describe("grouping", () => {
  const rows = [
    app({ applied_at: "2026-11-05", category: "IT support & helpdesk", status: "interviewing" }),
    app({ applied_at: "2026-11-20", category: "IT support & helpdesk" }),
    app({ applied_at: "2026-12-02", cv_id: "cv2" }),
    app({ applied_at: null, cv_id: null }),
    app({ status: "saved", applied_at: null }),
  ];
  it("groups by month, leaving out applications with no date, oldest first", () => {
    const m = byMonth(rows);
    expect(m.map((r) => r.label)).toEqual(["2026-11", "2026-12"]);
    expect(m[0]).toMatchObject({ submitted: 2, invited: 1, rate: 50 });
  });
  it("groups by category and by CV, ignoring saved applications", () => {
    expect(byCategory(rows)[0]).toMatchObject({ label: "IT support & helpdesk", submitted: 2 });
    const cv = byCv(rows, (id) => `CV ${id}`);
    expect(cv.map((r) => r.label).sort()).toEqual(["CV cv1", "CV cv2", "No CV recorded"].sort());
    expect(cv.reduce((n, r) => n + r.submitted, 0)).toBe(4);
  });
});

describe("responseStats", () => {
  it("counts replies, no-replies and the median days to the first reply", () => {
    const s = responseStats([
      app({ applied_at: "2026-12-01", first_response_at: "2026-12-04", response_outcome: "interview", status: "interviewing" }),
      app({ applied_at: "2026-12-01", first_response_at: "2026-12-11", response_outcome: "rejected", status: "rejected" }),
      app({ applied_at: "2026-12-01", response_outcome: "no_reply" }),
      app({ applied_at: "2026-12-01" }),
    ]);
    expect(s.submitted).toBe(4);
    expect(s.responded).toBe(2);
    expect(s.responseRate).toBe(50);
    expect(s.noReply).toBe(1);
    expect(s.medianDays).toBe(7);
    expect(s.daysSample).toBe(2);
  });
  it("has no median without dates", () => {
    expect(responseStats([app()]).medianDays).toBeNull();
  });
});

describe("job category", () => {
  it("reads the title first", () => {
    expect(detectCategory("IT Support Technician", "")).toBe("IT support & helpdesk");
    expect(detectCategory("Full Stack Developer", "")).toBe("Software development");
    expect(detectCategory("Data Analyst Intern", "")).toBe("Data & analytics");
    expect(detectCategory("Junior Business Analyst", "")).toBe("Business analysis & project");
  });
  it("falls back to the description only with at least three keyword hits, else General", () => {
    expect(detectCategory("IT Internship", "Help desk support: troubleshoot user support issues and technical support tickets.")).toBe("IT support & helpdesk");
    expect(detectCategory("IT Internship", "A friendly team that does one network task.")).toBe("General IT / other");
  });
  it("prefers the user's own category", () => {
    expect(jobCategoryOf({ title: "IT Support", category: "Cybersecurity" })).toBe("Cybersecurity");
    expect(jobCategoryOf({ title: "IT Support", category: "  " })).toBe("IT support & helpdesk");
  });
});

describe("recording the first reply", () => {
  const base = { status: "applied" as const, applied_at: "2026-12-01", reached_interview: false };
  it("saves the outcome and date once, when the status first changes to a reply", () => {
    const u = buildUpdate(base, { status: "interviewing" }, "2026-12-10");
    expect(u.response_outcome).toBe("interview");
    expect(u.first_response_at).toBe("2026-12-10");
  });
  it("does not overwrite an earlier first reply (a later rejection keeps 'interview')", () => {
    const u = buildUpdate({ ...base, status: "interviewing", response_outcome: "interview", first_response_at: "2026-12-05" }, { status: "rejected" }, "2026-12-20");
    expect("response_outcome" in u).toBe(false);
    expect("first_response_at" in u).toBe(false);
  });
  it("lets the user set it by hand", () => {
    const u = buildUpdate(base, { status: "rejected", response_outcome: "no_reply", first_response_at: "2026-12-09" }, "2026-12-10");
    expect(u.response_outcome).toBe("no_reply");
    expect(u.first_response_at).toBe("2026-12-09");
  });
});

describe("summarise submitted", () => {
  it("does not count a withdrawn application that was never applied", () => {
    const s = summarise([
      { status: "withdrawn", reached_interview: false, applied_at: null },
      { status: "withdrawn", reached_interview: false, applied_at: "2026-12-01" },
      { status: "applied", reached_interview: true, applied_at: "2026-12-01" },
    ]);
    expect(s.submitted).toBe(2);
    expect(s.interviewRate).toBe(50);
  });
});
