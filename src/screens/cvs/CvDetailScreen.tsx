import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  deleteCv,
  getCv,
  getTemplateDataForCv,
  scoreCv,
  updateCvTexts,
  verdictFor,
  type TailoredCvWithJob,
} from "../../lib/cvs";
import { downloadBlob, downloadTextFile } from "../../lib/download";
import { CvPreview } from "../../components/CvPreview";
import { markdownToCvModel } from "../../lib/cvModel";
import { downloadAtsPdf } from "../../lib/cvPdf";
import { downloadAtsTemplatePdf } from "../../lib/cvTemplatePdf";
import { useAuth } from "../../context/useAuth";
import { errorMessage } from "../../lib/errors";

export function CvDetailScreen() {
  const { cvId } = useParams<{ cvId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [cv, setCv] = useState<TailoredCvWithJob | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingTemplatePdf, setGeneratingTemplatePdf] = useState(false);
  const [templatePdfError, setTemplatePdfError] = useState<string | null>(null);
  const [scoring, setScoring] = useState(false);
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [editing, setEditing] = useState<"cv" | "letter" | null>(null);
  const [draft, setDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (!cvId) return;
    getCv(cvId)
      .then(setCv)
      .catch((err) => setPageError(errorMessage(err, "Couldn't load this CV.")))
      .finally(() => setLoading(false));
  }, [cvId]);

  async function handleDownloadTemplatePdf() {
    if (!cv || !user?.email) return;
    setGeneratingTemplatePdf(true);
    setTemplatePdfError(null);
    try {
      const { bundle, jobContext } = await getTemplateDataForCv(cv, user.email);
      downloadAtsTemplatePdf(bundle, jobContext, `cv-template-${slug}.pdf`);
    } catch (err) {
      setTemplatePdfError(
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Something went wrong building this PDF — please try again."
      );
    } finally {
      setGeneratingTemplatePdf(false);
    }
  }

  async function handleDownloadDocx() {
    if (!cv) return;
    setTemplatePdfError(null);
    try {
      const { cvDocxBlob } = await import("../../lib/cvDocx");
      downloadBlob(`cv-${slug}.docx`, await cvDocxBlob(markdownToCvModel(cv.cv_content)));
    } catch (err) {
      setTemplatePdfError(errorMessage(err, "Couldn't build the Word file — please try again."));
    }
  }

  function startEdit(which: "cv" | "letter") {
    if (!cv) return;
    setEditing(which);
    setDraft(which === "cv" ? cv.cv_content : cv.cover_letter_content);
    setEditError(null);
  }

  async function saveEdit() {
    if (!cv || !editing) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const updated = await updateCvTexts(
        cv,
        editing === "cv" ? { cv_content: draft } : { cover_letter_content: draft }
      );
      setCv({ ...cv, ...updated });
      setEditing(null);
    } catch (err) {
      setEditError(errorMessage(err, "Couldn't save your changes."));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleScore() {
    if (!cv) return;
    setScoring(true);
    setScoreError(null);
    try {
      const updated = await scoreCv(cv);
      setCv({ ...cv, ...updated, jobs: cv.jobs });
    } catch (err) {
      setScoreError(
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Something went wrong scoring this CV — please try again."
      );
    } finally {
      setScoring(false);
    }
  }

  async function handleDelete() {
    if (!cv) return;
    setPageError(null);
    try {
      await deleteCv(cv.id);
      navigate("/cvs");
    } catch (err) {
      setPageError(errorMessage(err, "Couldn't delete this CV."));
    }
  }

  if (loading) {
    return <p className="text-on-surface-variant">Loading…</p>;
  }

  if (!cv) {
    return (
      <div>
        <p role="alert" className="text-on-surface-variant">
          {pageError ?? "That CV couldn't be found."}
        </p>
        <Link to="/cvs" className="mt-2 inline-block text-sm font-medium text-primary">
          Back to My CVs
        </Link>
      </div>
    );
  }

  const slug = (cv.jobs?.company_name || "cv").toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <div className="space-y-6">
      <div>
        <Link to="/cvs" className="text-sm font-medium text-primary">
          ← Back to My CVs
        </Link>
      </div>
      {pageError && (
        <p role="alert" className="text-sm text-danger">
          {pageError}
        </p>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">{cv.jobs?.title || "Untitled role"}</h1>
          <p className="mt-1 text-on-surface-variant">{cv.jobs?.company_name || "Unknown company"}</p>
          <p className="mt-1 text-xs text-on-surface-variant">
            Generated {new Date(cv.generated_at).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-on-surface">Am I qualified to apply with this CV?</h2>
          <button
            onClick={handleScore}
            disabled={scoring}
            className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container disabled:opacity-60"
          >
            {scoring ? "Scoring…" : cv.fit_score === null ? "Score this CV" : "Re-score"}
          </button>
        </div>
        {scoreError && <p className="mt-3 text-sm text-danger">{scoreError}</p>}
        {cv.fit_score === null ? (
          <p className="mt-3 text-sm text-on-surface-variant">
            This CV hasn't been scored yet. Click "Score this CV" to compare its contents against
            the job posting.
          </p>
        ) : (
          (() => {
            const verdict = verdictFor(
              cv.fit_score,
              cv.fit_matched_skills.length + cv.fit_missing_skills.length
            );
            const toneClass = {
              green: "border-green-300 bg-green-100 text-green-800 dark:border-green-700 dark:bg-green-900/40 dark:text-green-200",
              amber: "border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-700 dark:bg-amber-900/40 dark:text-amber-200",
              red: "border-red-300 bg-red-100 text-red-800 dark:border-red-700 dark:bg-red-900/40 dark:text-red-200",
            }[verdict.tone];
            return (
              <>
                <p className="mt-3 text-4xl font-bold text-on-surface">
                  {cv.fit_score}
                  <span className="text-lg font-medium text-on-surface-variant">/100</span>
                </p>
                <p className={`mt-2 inline-block rounded-md border px-3 py-1 text-sm font-semibold ${toneClass}`}>
                  {verdict.label}
                </p>
                <p className="mt-2 text-sm text-on-surface-variant">{verdict.advice}</p>
                {cv.fit_matched_skills.length > 0 && (
                  <p className="mt-3 text-sm text-on-surface">
                    <span className="font-medium">On this CV: </span>
                    {cv.fit_matched_skills.join(", ")}
                  </p>
                )}
                {cv.fit_missing_skills.length > 0 && (
                  <p className="mt-1 text-sm text-on-surface">
                    <span className="font-medium">Job asks for, not on this CV: </span>
                    {cv.fit_missing_skills.join(", ")}
                  </p>
                )}
                <p className="mt-3 text-xs text-on-surface-variant">
                  This is a keyword-overlap check against a fixed skill list, not a guarantee. The
                  tailored CV only reorders what's on your profile, so to raise the score, add real
                  skills or experience to your profile and generate a new CV.
                </p>
              </>
            );
          })()
        )}
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="whitespace-nowrap font-semibold text-on-surface">Tailored CV</h2>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleDownloadTemplatePdf}
              disabled={generatingTemplatePdf}
              className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-60"
            >
              {generatingTemplatePdf ? "Building…" : "Download using your template"}
            </button>
            <button
              onClick={() => downloadAtsPdf(cv.cv_content, `cv-ats-${slug}.pdf`)}
              className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container"
            >
              Download plain ATS PDF
            </button>
            <button
              onClick={() => startEdit("cv")}
              className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container"
            >
              Edit CV
            </button>
            <button
              onClick={handleDownloadDocx}
              className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container"
            >
              Download .docx
            </button>
            <button
              onClick={() => downloadTextFile(`cv-${slug}.md`, cv.cv_content, "text/markdown")}
              className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container"
            >
              Download .md
            </button>
          </div>
        </div>
        {templatePdfError && <p className="mt-2 text-sm text-danger">{templatePdfError}</p>}
        <p className="mt-2 text-xs text-on-surface-variant">
          "Download using your template" matches the layout of your uploaded CV-Template-ATS
          document (Education & Certifications, Tools & Technologies, Professional Experience,
          References) built fresh from your current profile. "Plain ATS PDF" is the simpler
          single-column layout from the generator above. Your edits appear in the preview, the plain
          ATS PDF, the .docx and the .md; the template PDF is rebuilt from your profile.
        </p>
        {editing === "cv" ? (
          <Editor
            label="Edit your CV text"
            hint="Plain text with # for your name, ## for sections and ### for each job or qualification. Only keep claims that are true."
            value={draft}
            onChange={setDraft}
            onSave={saveEdit}
            onCancel={() => setEditing(null)}
            saving={savingEdit}
            error={editError}
          />
        ) : (
          <CvPreview markdown={cv.cv_content} />
        )}
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-on-surface">Cover letter</h2>
          <div className="flex gap-2">
            <button
              onClick={() => startEdit("letter")}
              className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container"
            >
              Edit
            </button>
            <button
              onClick={() => downloadTextFile(`cover-letter-${slug}.txt`, cv.cover_letter_content)}
              className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container"
            >
              Download .txt
            </button>
          </div>
        </div>
        {editing === "letter" ? (
          <Editor
            label="Edit your cover letter"
            hint="Make it sound like you, and keep every claim true."
            value={draft}
            onChange={setDraft}
            onSave={saveEdit}
            onCancel={() => setEditing(null)}
            saving={savingEdit}
            error={editError}
          />
        ) : (
          <pre className="mt-3 whitespace-pre-wrap font-sans text-sm text-on-surface">
            {cv.cover_letter_content}
          </pre>
        )}
      </div>

      <button onClick={handleDelete} className="text-sm font-medium text-danger">
        Delete this CV
      </button>
    </div>
  );
}

function Editor(props: {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
  error: string | null;
}) {
  return (
    <div className="mt-3">
      <label className="block text-sm font-medium text-on-surface">
        {props.label}
        <textarea
          className="input mt-1 font-mono text-sm"
          rows={18}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
        />
      </label>
      <p className="mt-1 text-xs text-on-surface-variant">{props.hint}</p>
      {props.error && <p role="alert" className="mt-2 text-sm text-danger">{props.error}</p>}
      <div className="mt-3 flex gap-2">
        <button
          onClick={props.onSave}
          disabled={props.saving}
          className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-60"
        >
          {props.saving ? "Saving…" : "Save changes"}
        </button>
        <button
          onClick={props.onCancel}
          className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
