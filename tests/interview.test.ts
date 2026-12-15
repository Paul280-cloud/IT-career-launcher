import { describe, expect, it } from "vitest";
import { validateFeedback } from "../supabase/functions/_shared/interview";
import { basicCheck, selectQuestions, summariseSession, type AnswerFeedback } from "../src/lib/mockInterview";
import type { PrepQuestion } from "../src/lib/interviewPrep";

const CANDIDATE = "Built a Supabase app with React and TypeScript for 4 users.\nTechnical Support Technician: diagnosed technical faults and performed on-site troubleshooting for business clients.";
const ANSWER = "At my support job I diagnosed faults on site and explained the fix to customers. I built a small React app too.";

const sc = (n: number) => ({ score: n, note: "ok" });
const base = {
  scores: { relevance: sc(4), structure: sc(3), evidence: sc(3), communication: sc(4), technical: null, confidence: sc(3) },
  strengths: ["Clear example", "Plain language", "Own role is clear", "Fourth one dropped"],
  improvements: ["Add a result"],
  example_answer: "At my support job I diagnosed technical faults and performed on-site troubleshooting for business clients, then explained each fix.",
  based_on: "diagnosed technical faults and performed on-site troubleshooting",
};

describe("validateFeedback", () => {
  it("accepts a good reply, allows null technical, and caps lists at three", () => {
    const f = validateFeedback(`Here: ${JSON.stringify(base)}`, CANDIDATE, ANSWER)!;
    expect(f.scores.technical).toBeNull();
    expect(f.scores.relevance!.score).toBe(4);
    expect(f.strengths).toHaveLength(3);
    expect(f.example).not.toBeNull();
  });
  it("clamps scores into 1 to 5 and rounds them", () => {
    const f = validateFeedback(JSON.stringify({ ...base, scores: { ...base.scores, relevance: sc(9), structure: sc(0), evidence: sc(3.6) } }), CANDIDATE, ANSWER)!;
    expect(f.scores.relevance!.score).toBe(5);
    expect(f.scores.structure!.score).toBe(1);
    expect(f.scores.evidence!.score).toBe(4);
  });
  it("rejects replies missing a required criterion, or that aren't JSON", () => {
    expect(validateFeedback(JSON.stringify({ ...base, scores: { ...base.scores, confidence: null } }), CANDIDATE, ANSWER)).toBeNull();
    expect(validateFeedback("no json", CANDIDATE, ANSWER)).toBeNull();
    expect(validateFeedback("{bad", CANDIDATE, ANSWER)).toBeNull();
  });
  it("drops an example that adds tools, numbers or names not in the profile or answer", () => {
    const f = validateFeedback(JSON.stringify({ ...base, example_answer: "I managed Azure and Active Directory for 200 users at Google." }), CANDIDATE, ANSWER)!;
    expect(f.example).toBeNull();
    expect(f.exampleNote).toMatch(/discarded/);
  });
  it("drops an example whose source quote is not on the profile", () => {
    const f = validateFeedback(JSON.stringify({ ...base, based_on: "ran a data centre in Cape Town" }), CANDIDATE, ANSWER)!;
    expect(f.example).toBeNull();
  });
  it("allows the job title and company name, but not skills taken from the job description", () => {
    const withCompany = { ...base, example_answer: "I want the IT Internship at SNG GrantThornton because I diagnosed faults on site.", based_on: null };
    expect(validateFeedback(JSON.stringify(withCompany), CANDIDATE, ANSWER)!.example).toBeNull();
    expect(validateFeedback(JSON.stringify(withCompany), CANDIDATE, ANSWER, "IT Internship\nSNG GrantThornton")!.example).not.toBeNull();
    const withTool = { ...base, example_answer: "I used Active Directory to diagnose faults on site.", based_on: null };
    expect(validateFeedback(JSON.stringify(withTool), CANDIDATE, ANSWER, "IT Internship\nSNG GrantThornton")!.example).toBeNull();
  });
  it("allows facts that appear in the user's own answer", () => {
    const f = validateFeedback(JSON.stringify({ ...base, example_answer: "I built a small React app and diagnosed faults on site.", based_on: null }), CANDIDATE, ANSWER)!;
    expect(f.example).not.toBeNull();
  });
});

describe("selectQuestions", () => {
  const q = (category: PrepQuestion["category"], n: number): PrepQuestion => ({ question: `${category} ${n}`, category, evidence: [], tip: "" });
  const prep = [q("Opening", 1), q("Opening", 2), q("Skill you have", 1), q("Skill you have", 2), q("Skill you have", 3), q("Skill to be honest about", 1), q("Skill to be honest about", 2), q("Behavioural", 1), q("Behavioural", 2), q("Closing", 1)];
  it("builds a short ordered set without the closing question", () => {
    const picked = selectQuestions(prep);
    expect(picked.map((x) => x.question)).toEqual(["Opening 1", "Opening 2", "Skill you have 1", "Skill you have 2", "Skill to be honest about 1", "Behavioural 1"]);
  });
  it("respects a smaller maximum and handles an empty list", () => {
    expect(selectQuestions(prep, 3)).toHaveLength(3);
    expect(selectQuestions([])).toEqual([]);
  });
});

describe("basicCheck", () => {
  it("passes a structured answer and fails a thin, hedgy one", () => {
    const good = "When a client's alarm panel kept failing, I diagnosed the fault on site, replaced the faulty sensor and tested the system. I explained the cause to the client. The result was no further call-outs and I learned to document each fix. ".repeat(2);
    expect(basicCheck(good).checks.every((c) => c.pass)).toBe(true);
    const thin = basicCheck("Maybe I think it was okay, kind of.");
    expect(thin.checks.filter((c) => !c.pass).length).toBeGreaterThanOrEqual(3);
    expect(thin.words).toBe(8);
  });
});

describe("summariseSession", () => {
  const fb = (a: number, b: number): AnswerFeedback => ({
    scores: { relevance: sc(a), structure: sc(b), evidence: sc(5), communication: sc(5), technical: null, confidence: sc(5) },
    strengths: [], improvements: [], example: null, exampleNote: "",
  });
  it("averages only AI-scored answers per criterion and names the weakest", () => {
    const s = summariseSession([{ scored_by: "ai", feedback: fb(2, 3) }, { scored_by: "ai", feedback: fb(4, 3) }, { scored_by: "basic", feedback: null }]);
    expect(s.answered).toBe(3);
    expect(s.aiScored).toBe(2);
    expect(s.averages.find((a) => a.key === "relevance")!.average).toBe(3);
    expect(s.averages.find((a) => a.key === "technical")).toBeUndefined();
    expect(s.weakest.map((w) => w.key)).toEqual(["relevance", "structure"]);
  });
  it("has no overall when nothing was AI-scored", () => {
    const s = summariseSession([{ scored_by: "basic", feedback: null }]);
    expect(s.overall).toBeNull();
    expect(s.averages).toEqual([]);
  });
});
