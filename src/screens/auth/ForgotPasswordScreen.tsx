import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { requestPasswordReset } from "../../lib/auth";

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      // Only real failures (for example too many requests) are shown. The success message is
      // the same whether or not an account exists, so the form can't be used to find accounts.
      setError(err instanceof Error ? err.message : "Could not send the reset email. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm rounded-lg border border-line bg-card p-6">
        <h1 className="text-xl font-bold text-on-surface">Reset your password</h1>
        {sent ? (
          <p role="status" className="mt-4 text-sm text-on-surface-variant">
            If an account exists for {email.trim()}, a reset link is on its way. Check your inbox and spam folder. The link works for a limited time.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <p className="text-sm text-on-surface-variant">Enter your account email and we will send you a link to choose a new password.</p>
            <div>
              <label className="block text-sm font-medium text-on-surface" htmlFor="email">
                Email
              </label>
              <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input mt-1" />
            </div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-60"
            >
              {submitting ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
        <p className="mt-4 text-center text-sm text-on-surface-variant">
          <Link to="/login" className="font-medium text-primary">
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
}
