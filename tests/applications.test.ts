import { describe, expect, it } from "vitest";
import { buildUpdate, summarise } from "../src/lib/applications";

describe("buildUpdate", () => {
  const base = { status: "saved" as const, applied_at: null, reached_interview: false };

  it("stamps today as the applied date when moving to applied", () => {
    const u = buildUpdate(base, { status: "applied" }, "2026-12-11");
    expect(u.status).toBe("applied");
    expect(u.applied_at).toBe("2026-12-11");
  });
  it("keeps a date the user typed instead of overwriting it", () => {
    const u = buildUpdate(base, { status: "applied", applied_at: "2026-12-01" }, "2026-12-11");
    expect(u.applied_at).toBe("2026-12-01");
  });
  it("does not restamp an existing applied date", () => {
    const u = buildUpdate({ ...base, applied_at: "2026-12-01" }, { status: "applied" }, "2026-12-11");
    // Left out of the update entirely, so the stored date is untouched.
    expect("applied_at" in u).toBe(false);
  });
  it("remembers that an interview happened, even if later rejected", () => {
    expect(buildUpdate(base, { status: "interviewing" }).reached_interview).toBe(true);
    expect(buildUpdate(base, { status: "offer" }).reached_interview).toBe(true);
    expect(buildUpdate(base, { status: "rejected" }).reached_interview).toBeUndefined();
  });
  it("turns blank text fields into null", () => {
    expect(buildUpdate(base, { notes: "", reference_number: "" }).notes).toBeNull();
  });
});

describe("summarise", () => {
  it("counts statuses and computes an interview rate from submitted applications", () => {
    const s = summarise([
      { status: "saved", reached_interview: false },
      { status: "applied", reached_interview: false },
      { status: "rejected", reached_interview: true },
      { status: "offer", reached_interview: true },
    ]);
    expect(s.total).toBe(4);
    expect(s.submitted).toBe(3);
    expect(s.reachedInterview).toBe(2);
    expect(s.interviewRate).toBe(67);
    expect(s.byStatus.saved).toBe(1);
  });
  it("has no rate when nothing has been submitted", () => {
    expect(summarise([{ status: "saved", reached_interview: false }]).interviewRate).toBeNull();
    expect(summarise([]).interviewRate).toBeNull();
  });
});
