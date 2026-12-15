// Pure logic for mock interviews: choosing the questions, a clearly labelled basic check for
// when AI feedback isn't available, and summarising a session. Scores are about how an
// answer reads, never a prediction of an interview or hiring result.

import type { PrepQuestion } from "./interviewPrep";
import type { AnswerFeedback, Criterion } from "../../supabase/functions/_shared/interview";

export type { AnswerFeedback, Criterion };

export const CRITERIA_META: Array<{ key: Criterion; label: string; hint: string }> = [
  { key: "relevance", label: "Relevance", hint: "Answers the question asked, for this job" },
  { key: "structure", label: "Structure", hint: "Organised, for example situation, action, result" },
  { key: "evidence", label: "Evidence", hint: "Specific real examples, tools or numbers" },
  { key: "communication", label: "Communication", hint: "Clear and concise" },
  { key: "technical", label: "Technical accuracy", hint: "Correct technical content (technical questions only)" },
  { key: "confidence", label: "Confidence", hint: "Ownership and decisiveness in the wording (delivery can't be judged from text)" },
];

// A short, ordered practice set: opening, skills you have, one honest gap, one behavioural.
export function selectQuestions(prep: PrepQuestion[], max = 6): PrepQuestion[] {
  const byCat = (c: PrepQuestion["category"]) => prep.filter((q) => q.category === c);
  const picked = [
    ...byCat("Opening").slice(0, 2),
    ...byCat("Skill you have").slice(0, 2),
    ...byCat("Skill to be honest about").slice(0, 1),
    ...byCat("Behavioural").slice(0, 1),
  ];
  return picked.slice(0, max);
}

export type BasicCheck = { words: number; checks: Array<{ label: string; pass: boolean; tip: string }> };

// Not an AI judgement: simple, transparent checks on the text only.
export function basicCheck(answer: string): BasicCheck {
  const text = answer.trim();
  const words = text ? text.split(/\s+/).length : 0;
  const lower = text.toLowerCase();
  const hedges = (lower.match(/\b(maybe|kind of|sort of|i guess|i suppose|probably|i think)\b/g) ?? []).length;
  const first = (lower.match(/\bi\b/g) ?? []).length;
  const we = (lower.match(/\bwe\b/g) ?? []).length;
  return {
    words,
    checks: [
      { label: "Length (about 40 to 250 words)", pass: words >= 40 && words <= 250, tip: words < 40 ? "Add the situation, what you did and what happened." : words > 250 ? "Trim it to the strongest points." : "" },
      { label: "A specific example (something you built, fixed or led)", pass: /\b(built|created|developed|implemented|fixed|led|designed|installed|configured|deployed|resolved|tested|diagnosed)\b/.test(lower), tip: "Name one thing you actually did." },
      { label: "A result or what you learned", pass: /\b(result|resulted|learned|learnt|improved|reduced|saved|so that|which meant|outcome|worked|delivered)\b/.test(lower) || /\d/.test(lower), tip: "End with what happened, or what you learned." },
      { label: "Your own part is clear", pass: first >= 2 && first >= we, tip: "Say what you did (\"I\"), not only what the team did." },
      { label: "Little hedging", pass: hedges <= 2, tip: "Replace \"maybe\" and \"I think\" with a plain statement where you're sure." },
    ],
  };
}

export type SessionAnswer = { scored_by: "ai" | "basic"; feedback: AnswerFeedback | null };

export type SessionSummary = {
  answered: number;
  aiScored: number;
  averages: Array<{ key: Criterion; label: string; average: number; count: number }>;
  overall: number | null;
  weakest: Array<{ key: Criterion; label: string; average: number }>;
};

export function summariseSession(rows: SessionAnswer[]): SessionSummary {
  const scored = rows.filter((r) => r.scored_by === "ai" && r.feedback);
  const averages = CRITERIA_META.map((m) => {
    const values = scored.map((r) => r.feedback!.scores[m.key]?.score).filter((v): v is number => typeof v === "number");
    return { key: m.key, label: m.label, count: values.length, average: values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : 0 };
  }).filter((a) => a.count > 0);
  const all = averages.flatMap((a) => Array(a.count).fill(a.average) as number[]);
  const overall = all.length ? Math.round((all.reduce((x, y) => x + y, 0) / all.length) * 10) / 10 : null;
  const weakest = [...averages].sort((a, b) => a.average - b.average).slice(0, 2).filter((a) => a.average < 4);
  return { answered: rows.length, aiScored: scored.length, averages, overall, weakest: weakest.map(({ key, label, average }) => ({ key, label, average })) };
}
