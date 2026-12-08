import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export function DashboardScreen() {
  const { user } = useAuth();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">Welcome back{user?.email ? "" : ""}</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Here's where your job search will live once the later phases are built: job analysis,
          CV tailoring, application tracking and interview prep.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <DashboardCard
          to="/profile"
          title="Finish your profile"
          body="Your tailored CVs and fit scores are only as good as the master profile behind them."
        />
        <DashboardCard
          to="/jobs"
          title="Find IT jobs"
          body="Paste a job link to verify the employer and see your fit score."
        />
        <DashboardCard
          to="/applications"
          title="Track applications"
          body="See every application's status in one pipeline, from analysed to offer."
        />
      </div>
    </div>
  );
}

function DashboardCard({ to, title, body }: { to: string; title: string; body: string }) {
  return (
    <Link to={to} className="rounded-lg border border-line bg-white p-5 hover:bg-surface-container">
      <h2 className="font-semibold text-on-surface">{title}</h2>
      <p className="mt-2 text-sm text-on-surface-variant">{body}</p>
    </Link>
  );
}
