import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MIN_PASSWORD_LENGTH, updatePassword } from "../../lib/auth";
import { supabase } from "../../lib/supabase";

// The reset link signs the person in briefly (Supabase reads the link when the page loads).
// If no session appears, the link was invalid or has expired.
export function ResetPasswordScreen() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"checking" | "yes" | "no">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady("yes");
    });
    const timer = setTimeout(async () => {
      const { data } = await supabase.auth.getSession();
      if (!cancelled) setReady(data.session ? "yes" : "no");
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setSubmitting(true);
    try {
      await updatePassword(password);
      setDone(true);
      setTimeout(() => navigate("/dashboard"), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change your password. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm rounded-lg border border-line bg-card p-6">
        <h1 className="text-xl font-bold text-on-surface">Choose a new password</h1>
        {ready === "checking" && <p className="mt-4 text-sm text-on-surface-variant">Checking your reset link…</p>}
        {ready === "no" && (
          <p role="alert" className="mt-4 text-sm text-on-surface-variant">
            This reset link is invalid or has expired. <Link to="/forgot-password" className="font-medium text-primary">Request a new one</Link>.
          </p>
        )}
        {ready === "yes" && done && (
          <p role="status" className="mt-4 text-sm text-green-700 dark:text-green-400">Your password was changed. Taking you to your dashboard…</p>
        )}
        {ready === "yes" && !done && (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-on-surface" htmlFor="new-password">New password</label>
              <input id="new-password" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input mt-1" />
            </div>
            <div>
              <label className="block text-sm font-medium text-on-surface" htmlFor="confirm-password">Confirm new password</label>
              <input id="confirm-password" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="input mt-1" />
            </div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-60"
            >
              {submitting ? "Saving…" : "Change password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
