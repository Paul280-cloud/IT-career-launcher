import { describe, expect, it } from "vitest";
import { analyseGaps, type GapJob } from "../src/lib/skillGaps";
import { groupGoals, isOverdue, normaliseSkill, type CareerGoal } from "../src/lib/careerGoals";
import { LEARNING_RESOURCES, resourcesFor } from "../src/data/learningResources";
import { validatePlan, type AllowedMap } from "../supabase/functions/_shared/plan";

const job = (id: string, text: string, aiKeywords?: GapJob["aiKeywords"]): GapJob => ({ id, title: `Job ${id}`, raw_description: text, aiKeywords });

describe("analyseGaps", () => {
  const candidate = "I build websites with JavaScript and HTML.";

  it("ranks skills by how many jobs mention them, once per job", () => {
    const r = analyseGaps(
      [job("1", "We need Python and SQL. Python daily."), job("2", "Python and Docker"), job("3", "SQL and JavaScript")],
      candidate
    );
    expect(r.gaps.map((g) => g.skill).slice(0, 2)).toEqual(["python", "sql"]);
    expect(r.gaps[0].jobCount).toBe(2);
    expect(r.gaps.find((g) => g.skill === "javascript")).toBeUndefined();
  });

  it("skips skills already on the profile, in the text or the skills list", () => {
    const r = analyseGaps([job("1", "Docker and Python")], candidate, ["Docker"]);
    expect(r.gaps.map((g) => g.skill)).toEqual(["python"]);
  });

  it("counts AI essential keywords and merges them with rule-based hits", () => {
    const r = analyseGaps(
      [job("1", "Python needed", [{ term: "Python", kind: "essential" }, { term: "Power BI", kind: "preferred" }])],
      candidate
    );
    const py = r.gaps.find((g) => g.skill === "python");
    expect(py?.jobCount).toBe(1);
    expect(py?.essentialCount).toBe(1);
    expect(r.gaps.find((g) => g.skill === "power bi")?.essentialCount).toBe(0);
  });

  it("leaves degrees and soft skills out of the learning ranking", () => {
    const r = analyseGaps(
      [job("1", "x", [
        { term: "BCom in Information Systems", kind: "essential" },
        { term: "Analytical and problem-solving skills", kind: "essential" },
        { term: "Data management", kind: "essential" },
      ])],
      candidate
    );
    expect(r.gaps.map((g) => g.skill)).toEqual(["data management"]);
  });

  it("is honest about small samples and empty lists", () => {
    expect(analyseGaps([], candidate).note).toMatch(/Save some jobs/);
    expect(analyseGaps([job("1", "Python")], candidate).note).toMatch(/first look/);
    expect(analyseGaps([job("1", "a"), job("2", "b"), job("3", "c")], candidate).note).toBeNull();
  });

  it("attaches only checked resources, none for unknown skills", () => {
    const r = analyseGaps([job("1", "Python and ITIL")], candidate);
    expect(r.gaps.find((g) => g.skill === "python")?.resources.length).toBe(1);
    expect(r.gaps.find((g) => g.skill === "itil")?.resources).toEqual([]);
  });
});

describe("learning resources", () => {
  it("are all free, https and carry a verification date", () => {
    for (const r of LEARNING_RESOURCES) {
      expect(r.free).toBe(true);
      expect(r.url.startsWith("https://")).toBe(true);
      expect(r.verifiedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.skills.length).toBeGreaterThan(0);
    }
    expect(new Set(LEARNING_RESOURCES.map((r) => r.id)).size).toBe(LEARNING_RESOURCES.length);
  });
  it("matches skills case-insensitively", () => {
    expect(resourcesFor(" SQL ")[0]?.id).toBe("sqlbolt");
    expect(resourcesFor("cobol")).toEqual([]);
  });
});

describe("validatePlan", () => {
  const allowed: AllowedMap = new Map([["python", ["python-tutorial"]], ["itil", []]]);
  const reply = (tasks: unknown[]) => JSON.stringify({ weeks: [{ week: 1, focus: "Start", tasks }] });

  it("keeps tasks that use an allowed resource", () => {
    const r = validatePlan(reply([{ skill: "Python", task: "Read chapters 1 to 4", resource_id: "python-tutorial", hours: 3 }]), allowed);
    expect(r?.weeks[0].tasks[0]).toMatchObject({ skill: "python", resourceId: "python-tutorial", hours: 3 });
    expect(r?.dropped).toBe(0);
  });
  it("drops invented resources, unknown skills and tasks with links", () => {
    const r = validatePlan(
      reply([
        { skill: "python", task: "Do a course", resource_id: "made-up-course", hours: 2 },
        { skill: "rust", task: "Learn Rust", resource_id: null, hours: 2 },
        { skill: "python", task: "Visit https://evil.example", resource_id: null, hours: 2 },
        { skill: "itil", task: "Read about ITIL basics", resource_id: null, hours: 2 },
      ]),
      allowed
    );
    expect(r?.dropped).toBe(3);
    expect(r?.weeks[0].tasks.map((t) => t.skill)).toEqual(["itil"]);
  });
  it("rejects a resource id that belongs to another skill, clamps hours, and rejects bad output", () => {
    const other: AllowedMap = new Map([["python", ["python-tutorial"]], ["sql", ["sqlbolt"]]]);
    const r = validatePlan(reply([{ skill: "python", task: "x y", resource_id: "sqlbolt", hours: 2 }, { skill: "sql", task: "Practise joins", resource_id: "sqlbolt", hours: 99 }]), other);
    expect(r?.dropped).toBe(1);
    expect(r?.weeks[0].tasks[0].hours).toBe(10);
    expect(validatePlan("not json", allowed)).toBeNull();
    expect(validatePlan(reply([{ skill: "rust", task: "x", resource_id: null }]), allowed)).toBeNull();
  });
});

describe("goals", () => {
  const goal = (over: Partial<CareerGoal>): CareerGoal => ({
    id: "g", profile_id: "p", skill: "python", status: "todo", target_date: null, resource_id: null, notes: null, created_at: "", updated_at: "", ...over,
  });
  it("groups by status", () => {
    const g = groupGoals([goal({ id: "1" }), goal({ id: "2", status: "learning" }), goal({ id: "3", status: "done" })]);
    expect([g.todo.length, g.learning.length, g.done.length]).toEqual([1, 1, 1]);
  });
  it("flags overdue goals only when unfinished", () => {
    expect(isOverdue(goal({ target_date: "2026-12-01" }), "2026-12-15")).toBe(true);
    expect(isOverdue(goal({ target_date: "2026-12-01", status: "done" }), "2026-12-15")).toBe(false);
    expect(isOverdue(goal({ target_date: null }), "2026-12-15")).toBe(false);
  });
  it("normalises skill names", () => {
    expect(normaliseSkill("  Power   BI ")).toBe("power bi");
  });
});
