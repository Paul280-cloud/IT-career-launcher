import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { supabase } from "../../lib/supabase";
import { ThemeToggle } from "../../components/ThemeToggle";

// Real information only: the signed-in account and how many AI requests were used in the last
// 24 hours (the same count the daily limit uses).
export function SettingsScreen() {
  const { user } = useAuth();
  const [used, setUsed] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    supabase
      .from("ai_reviews")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", user.id)
      .gte("created_at", since)
      .then(({ count, error }) => setUsed(error ? null : count ?? 0));
  }, [user]);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold text-on-surface">Settings</h1>

      <section className="rounded-lg border border-line bg-card p-5">
        <h2 className="font-semibold text-on-surface">Account</h2>
        <p className="mt-1 text-sm text-on-surface-variant">Signed in as {user?.email ?? "unknown"}.</p>
        <p className="mt-1 text-sm text-on-surface-variant">
          Your name, skills and experience are edited on the <Link className="underline" to="/profile">Profile</Link> page.
        </p>
      </section>

      <section className="rounded-lg border border-line bg-card p-5">
        <h2 className="font-semibold text-on-surface">Appearance</h2>
        <div className="mt-2 flex items-center gap-3 text-sm text-on-surface-variant">
          <ThemeToggle />
          <span>Switch between light and dark.</span>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-card p-5">
        <h2 className="font-semibold text-on-surface">AI usage</h2>
        <p className="mt-1 text-sm text-on-surface-variant">
          {used === null ? "Usage could not be loaded." : `${used} AI request${used === 1 ? "" : "s"} used in the last 24 hours.`} Job reviews, wording help, interview feedback and study plans all share one daily allowance. Repeating an identical request shows the saved result and costs nothing.
        </p>
      </section>

      <section className="rounded-lg border border-line bg-card p-5">
        <h2 className="font-semibold text-on-surface">How your data is used</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-on-surface-variant">
          <li>Only you can see your profile, jobs, CVs, applications and goals.</li>
          <li>When you use AI features, the relevant job text and profile text are sent to the AI provider to produce the result.</li>
          <li>The app never submits an application for you and never claims a skill you have not added yourself.</li>
          <li>Scores are guides to improve your application, not predictions of an interview or job.</li>
        </ul>
      </section>
    </div>
  );
}
