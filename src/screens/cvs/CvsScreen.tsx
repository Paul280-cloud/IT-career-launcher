import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { listCvs, type TailoredCvWithJob } from "../../lib/cvs";
import { errorMessage } from "../../lib/errors";

export function CvsScreen() {
  const { user } = useAuth();
  const [cvs, setCvs] = useState<TailoredCvWithJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    listCvs(user.id)
      .then(setCvs)
      .catch((err) => setError(errorMessage(err, "Couldn't load your CVs.")))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">My CVs</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Every tailored CV and cover letter you've generated, one per application. Go to a
          job's Analyse page to generate a new one.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-on-surface-variant">Loading…</p>
      ) : cvs.length === 0 ? (
        <p className="text-sm text-on-surface-variant">
          Nothing generated yet. Open a job in{" "}
          <Link to="/jobs" className="font-medium text-primary">
            Find IT Jobs
          </Link>{" "}
          and click "Generate tailored CV".
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-card">
          {cvs.map((cv) => (
            <li key={cv.id} className="flex items-center justify-between gap-4 p-4">
              <div>
                <Link to={`/cvs/${cv.id}`} className="font-medium text-on-surface hover:text-primary">
                  {cv.jobs?.title || "Untitled role"}
                </Link>
                <p className="text-sm text-on-surface-variant">{cv.jobs?.company_name || "Unknown company"}</p>
              </div>
              <span className="text-xs text-on-surface-variant">
                {new Date(cv.generated_at).toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
