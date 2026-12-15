import { useState } from "react";
import { Link } from "react-router-dom";
import { AiReviewError } from "../lib/aiReview";
import { requestWordingSuggestions, type WordingSuggestion } from "../lib/aiWording";
import { getCandidateCorpus, upsertProfile, type Profile } from "../lib/profile";
import { errorMessage } from "../lib/errors";

const TARGET_LABEL: Record<WordingSuggestion["target"], string> = {
  summary: "Your summary",
  experience: "A job description",
  project: "A project description",
};

export function WordingSuggestions({
  jobId, jobText, userId, profile, onProfileChanged,
}: {
  jobId: string;
  jobText: string;
  userId: string;
  profile: Profile;
  onProfileChanged: () => void;
}) {
  const [items, setItems] = useState<WordingSuggestion[] | null>(null);
  const [dropped, setDropped] = useState(0);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notEnabled, setNotEnabled] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function run(refresh: boolean) {
    setLoading(true);
    setError(null);
    setNotEnabled(null);
    setNote(null);
    try {
      const candidate = await getCandidateCorpus(userId);
      const res = await requestWordingSuggestions({ jobId, job: jobText, candidate, refresh });
      if (res.mode === "mock") setNotEnabled(res.message ?? "AI wording help isn't switched on yet.");
      else {
        setItems(res.suggestions);
        setDropped(res.dropped);
        setRemaining(res.remaining ?? null);
      }
    } catch (err) {
      setError(err instanceof AiReviewError ? err.message : "Couldn't get suggestions. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNote("Copied. Paste it into your profile and check it's accurate.");
    } catch {
      setNote("Couldn't copy automatically. Select the text and copy it yourself.");
    }
  }

  async function applySummary(s: WordingSuggestion) {
    const current = profile.summary ?? "";
    const next = current.replace(s.original, s.suggested);
    if (next === current) {
      setNote("Your summary has changed since this suggestion was made, so I haven't replaced it. Copy it instead.");
      return;
    }
    try {
      await upsertProfile({ id: profile.id, full_name: profile.full_name, summary: next });
      onProfileChanged();
      setNote("Your profile summary has been updated. Regenerate the tailored CV to use it.");
    } catch (err) {
      setNote(errorMessage(err, "Couldn't update your summary."));
    }
  }

  return (
    <section className="rounded-lg border border-line bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-on-surface">Improve wording with AI</h2>
        <button
          onClick={() => run(items !== null)}
          disabled={loading}
          className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container disabled:opacity-60"
        >
          {loading ? "Working…" : items ? "Suggest again" : "Suggest better wording"}
        </button>
      </div>
      <p className="mt-1 text-xs text-on-surface-variant">
        Rewords text you already wrote, using this job's vocabulary where it is accurate. It cannot add skills, tools or
        numbers that aren't on your profile, and nothing changes until you choose it. Your profile text is sent to an AI service.
      </p>

      {loading && <p role="status" className="mt-3 text-sm text-on-surface-variant">Reading the job and your profile. This can take up to 30 seconds.</p>}
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {notEnabled && <p role="status" className="mt-3 text-sm text-on-surface-variant">{notEnabled}</p>}
      {note && <p role="status" className="mt-3 text-sm text-on-surface">{note}</p>}

      {items && (
        <div className="mt-3 space-y-4">
          {items.length === 0 && (
            <p className="text-sm text-on-surface-variant">No safe suggestions this time. Your wording may already fit, or the AI's ideas needed details that aren't on your profile.</p>
          )}
          {items.map((s, i) => (
            <div key={i} className="rounded-md border border-line p-3 text-sm">
              <p className="text-xs font-medium text-on-surface-variant">{TARGET_LABEL[s.target]}</p>
              <p className="mt-1 text-on-surface-variant"><span className="font-medium text-on-surface">Now:</span> {s.original}</p>
              <p className="mt-1 text-on-surface"><span className="font-medium">Suggested:</span> {s.suggested}</p>
              {s.why && <p className="mt-1 text-xs text-on-surface-variant">{s.why}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={() => copy(s.suggested)} className="rounded-md border border-line px-2.5 py-1 text-xs font-medium text-primary hover:bg-surface-container">
                  Copy
                </button>
                {s.target === "summary" ? (
                  <button onClick={() => applySummary(s)} className="rounded-md border border-line px-2.5 py-1 text-xs font-medium text-primary hover:bg-surface-container">
                    Use as my summary
                  </button>
                ) : (
                  <Link to="/profile" className="rounded-md border border-line px-2.5 py-1 text-xs font-medium text-primary hover:bg-surface-container">
                    Edit in profile
                  </Link>
                )}
              </div>
            </div>
          ))}
          {dropped > 0 && (
            <p className="text-xs text-on-surface-variant">
              {dropped} suggestion{dropped === 1 ? " was" : "s were"} discarded because {dropped === 1 ? "it" : "they"} changed nothing or added details not found on your profile.
            </p>
          )}
          {remaining !== null && <p className="text-xs text-on-surface-variant">{remaining} AI request{remaining === 1 ? "" : "s"} left today.</p>}
        </div>
      )}
    </section>
  );
}
