import { Link } from "react-router-dom";
import { ThemeToggle } from "../../components/ThemeToggle";

export function WelcomeScreen() {
  return (
    <div className="min-h-screen bg-surface">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6">
        <span className="text-lg font-bold tracking-tight text-primary">IT Career Launcher</span>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            to="/login"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-on-surface hover:bg-surface-container"
          >
            Log in
          </Link>
          <Link
            to="/signup"
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-dark"
          >
            Sign up
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-on-surface md:text-5xl">
          Apply for IT jobs with a plan, not a guess.
        </h1>
        <p className="mt-4 text-lg text-on-surface-variant">
          Paste a job link. Get an honest read on the employer, an honest score against your real
          CV, and a tailored application — never fabricated, always reviewed by you before it goes
          anywhere.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            to="/signup"
            className="rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark"
          >
            Get started
          </Link>
          <Link
            to="/login"
            className="rounded-md border border-line px-5 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container"
          >
            I already have an account
          </Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-6 px-4 pb-20 md:grid-cols-3">
        {[
          {
            title: "1. Verify the employer",
            body: "Every job link gets a quick legitimacy check — green, amber, or red — before you spend time on it.",
          },
          {
            title: "2. See your real fit",
            body: "A 0–100 score against the job's actual requirements, built from your master CV, not guesswork.",
          },
          {
            title: "3. Apply with confidence",
            body: "A tailored CV and cover letter from your true history, with every application needing your go-ahead first.",
          },
        ].map((step) => (
          <div key={step.title} className="rounded-lg border border-line bg-card p-5">
            <h2 className="font-semibold text-on-surface">{step.title}</h2>
            <p className="mt-2 text-sm text-on-surface-variant">{step.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
