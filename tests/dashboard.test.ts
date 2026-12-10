import { describe, expect, it } from "vitest";
import { computeCompleteness, computeDashboardStats } from "../src/lib/dashboard";
import type { Job } from "../src/lib/jobs";
import type { TailoredCvWithJob } from "../src/lib/cvs";
import type { Profile } from "../src/lib/profile";

const job = (rating: Job["legitimacy_rating"], id = "j"): Job =>
  ({ id, legitimacy_rating: rating } as Job);
const cv = (score: number | null): TailoredCvWithJob =>
  ({ fit_score: score } as TailoredCvWithJob);

describe("computeDashboardStats", () => {
  it("counts legitimacy ratings and averages only scored CVs", () => {
    const stats = computeDashboardStats({
      jobs: [job("green"), job("green"), job("amber"), job("red"), job(null)],
      cvs: [cv(80), cv(40), cv(null)],
      completeness: { percent: 0, items: [] },
    });
    expect(stats.jobCount).toBe(5);
    expect(stats.legitimacy).toEqual({ green: 2, amber: 1, red: 1, unchecked: 1 });
    expect(stats.cvCount).toBe(3);
    expect(stats.averageCvScore).toBe(60);
  });
  it("returns a null average when nothing is scored and caps recent jobs at 5", () => {
    const stats = computeDashboardStats({
      jobs: Array.from({ length: 8 }, (_, i) => job("green", String(i))),
      cvs: [cv(null)],
      completeness: { percent: 0, items: [] },
    });
    expect(stats.averageCvScore).toBeNull();
    expect(stats.recentJobs).toHaveLength(5);
  });
});

describe("computeCompleteness", () => {
  it("is 0% for an empty profile and 100% for a full one", () => {
    const empty = computeCompleteness({
      profile: null, educationCount: 0, workCount: 0, skillCount: 0, projectCount: 0,
    });
    expect(empty.percent).toBe(0);

    const full = computeCompleteness({
      profile: {
        summary: "s", target_role: "r", phone: "1", location: "x", github_url: "https://g.com",
      } as Profile,
      educationCount: 1, workCount: 1, skillCount: 3, projectCount: 1,
    });
    expect(full.percent).toBe(100);
  });
  it("needs three skills to count the skills item", () => {
    const r = computeCompleteness({
      profile: null, educationCount: 0, workCount: 0, skillCount: 2, projectCount: 0,
    });
    expect(r.items.find((i) => i.label.includes("skills"))?.done).toBe(false);
  });
});

describe("computeDashboardStats applications", () => {
  it("summarises tracked applications and defaults to none", () => {
    const none = computeDashboardStats({ jobs: [], cvs: [], completeness: { percent: 0, items: [] } });
    expect(none.applications.total).toBe(0);
    const some = computeDashboardStats({
      jobs: [],
      cvs: [],
      applications: [
        { status: "applied", reached_interview: false },
        { status: "interviewing", reached_interview: true },
      ],
      completeness: { percent: 0, items: [] },
    });
    expect(some.applications.submitted).toBe(2);
    expect(some.applications.interviewRate).toBe(50);
  });
});
