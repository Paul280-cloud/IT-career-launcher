import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { getProfile, listSkills, upsertProfile, upsertSkill, type Profile } from "../../lib/profile";
import { extractTextFromFile } from "../../lib/cvImport";
import { parseCvText, type ParsedCv, type SectionKey } from "../../lib/cvParse";
import { errorMessage } from "../../lib/errors";
import { deleteOriginalCv, getOriginalCv, saveOriginalCv } from "../../lib/originalCv";

const SECTION_LABELS: Record<SectionKey, string> = {
  summary: "Summary",
  education: "Education",
  experience: "Experience",
  skills: "Skills",
  projects: "Projects",
  certifications: "Certifications",
  awards: "Awards",
  references: "References",
};

export function ImportCvScreen() {
  const { user } = useAuth();
  const [parsed, setParsed] = useState<ParsedCv | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pickLinks, setPickLinks] = useState(true);
  const [pickSummary, setPickSummary] = useState(true);
  const [pickSkills, setPickSkills] = useState<Set<string>>(new Set());
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState("");
  const [keepCopy, setKeepCopy] = useState(false);
  const [savedCopy, setSavedCopy] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    getOriginalCv(user.id).then((o) => setSavedCopy(o ? (o.file_name ?? "imported CV") : null)).catch(() => {});
  }, [user]);

  async function removeCopy() {
    if (!user) return;
    try {
      await deleteOriginalCv(user.id);
      setSavedCopy(null);
    } catch (err) {
      setError(errorMessage(err, "Couldn't delete the saved copy."));
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const text = await extractTextFromFile(file);
      const result = parseCvText(text);
      setRawText(text);
      setFileName(file.name);
      setParsed(result);
      setPickSkills(new Set(result.skills));
    } catch (err) {
      setParsed(null);
      setError(errorMessage(err, "Couldn't read that file."));
    } finally {
      setBusy(false);
    }
  }

  async function onImport() {
    if (!user || !parsed) return;
    setBusy(true);
    setError(null);
    try {
      const current = (await getProfile(user.id)) ?? null;
      const patch: Partial<Profile> & { id: string } = { id: user.id, full_name: current?.full_name ?? parsed.fullName ?? "" };
      const added: string[] = [];
      // Only fill fields that are currently empty — never overwrite what the user wrote.
      if (pickLinks) {
        if (!current?.linkedin_url && parsed.linkedin) { patch.linkedin_url = parsed.linkedin; added.push("LinkedIn"); }
        if (!current?.github_url && parsed.github) { patch.github_url = parsed.github; added.push("GitHub"); }
        if (!current?.portfolio_url && parsed.website) { patch.portfolio_url = parsed.website; added.push("website"); }
        if (!current?.phone && parsed.phone) { patch.phone = parsed.phone; added.push("phone"); }
      }
      if (pickSummary && !current?.summary && parsed.summary) { patch.summary = parsed.summary; added.push("summary"); }
      if (added.length) await upsertProfile(patch);
      if (keepCopy && rawText) {
        await saveOriginalCv(user.id, fileName, rawText);
        setSavedCopy(fileName);
      }

      const existing = new Set((await listSkills(user.id)).map((s) => s.name.toLowerCase()));
      let skillCount = 0;
      for (const name of pickSkills) {
        if (existing.has(name.toLowerCase())) continue;
        await upsertSkill({ profile_id: user.id, name });
        skillCount++;
      }
      setDone(
        `Imported ${added.length ? added.join(", ") : "no profile fields"} and ${skillCount} new skill${skillCount === 1 ? "" : "s"}.`
      );
    } catch (err) {
      setError(errorMessage(err, "Import failed."));
    } finally {
      setBusy(false);
    }
  }

  function toggleSkill(name: string) {
    setPickSkills((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  const sections = parsed
    ? (Object.keys(parsed.sections) as SectionKey[]).filter(
        (k) => parsed.sections[k].length > 0 && k !== "skills" && k !== "summary"
      )
    : [];

  return (
    <div className="space-y-6">
      <div>
        <Link to="/profile" className="text-sm text-primary hover:underline">← Back to profile</Link>
        <h1 className="mt-2 text-2xl font-bold text-on-surface">Import from your CV</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Choose a PDF or Word (.docx) CV. The file is read in your browser and is not uploaded.
          You review everything before anything is saved, and existing profile fields are never overwritten.
        </p>
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <label className="block text-sm font-medium text-on-surface" htmlFor="cv-file">CV file</label>
        <input
          id="cv-file"
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => onFile(e.target.files?.[0])}
          disabled={busy}
          className="mt-2 block text-sm text-on-surface"
        />
        {savedCopy && (
          <p className="mt-2 text-sm text-on-surface-variant">
            A copy of your CV text ({savedCopy}) is saved in your account for comparisons.{" "}
            <button onClick={removeCopy} className="font-medium text-primary underline">Delete saved copy</button>
          </p>
        )}
        {busy && <p role="status" className="mt-2 text-sm text-on-surface-variant">Working…</p>}
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </div>

      {parsed && (
        <div className="space-y-4">
          <div className="rounded-lg border border-line bg-card p-5">
            <h2 className="font-semibold text-on-surface">Contact details and summary</h2>
            <ul className="mt-2 space-y-1 text-sm text-on-surface-variant">
              <li>Name: {parsed.fullName ?? "not detected"}</li>
              <li>Email: {parsed.email ?? "not detected"}</li>
              <li>Phone: {parsed.phone ?? "not detected"}</li>
              <li>LinkedIn: {parsed.linkedin ?? "not detected"}</li>
              <li>GitHub: {parsed.github ?? "not detected"}</li>
              <li>Website: {parsed.website ?? "not detected"}</li>
            </ul>
            <label className="mt-3 flex items-center gap-2 text-sm text-on-surface">
              <input type="checkbox" checked={pickLinks} onChange={(e) => setPickLinks(e.target.checked)} />
              Fill empty phone and link fields on my profile
            </label>
            {parsed.summary && (
              <>
                <p className="mt-3 text-sm text-on-surface-variant">{parsed.summary}</p>
                <label className="mt-2 flex items-center gap-2 text-sm text-on-surface">
                  <input type="checkbox" checked={pickSummary} onChange={(e) => setPickSummary(e.target.checked)} />
                  Use as my summary if mine is empty
                </label>
              </>
            )}
          </div>

          <div className="rounded-lg border border-line bg-card p-5">
            <h2 className="font-semibold text-on-surface">Skills found ({parsed.skills.length})</h2>
            {parsed.skills.length === 0 ? (
              <p className="mt-2 text-sm text-on-surface-variant">No skills section was detected.</p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {parsed.skills.map((s) => (
                  <label key={s} className="flex items-center gap-1 rounded-full border border-line px-3 py-1 text-sm text-on-surface">
                    <input type="checkbox" checked={pickSkills.has(s)} onChange={() => toggleSkill(s)} />
                    {s}
                  </label>
                ))}
              </div>
            )}
            <p className="mt-2 text-xs text-on-surface-variant">Skills already on your profile are skipped.</p>
          </div>

          {sections.length > 0 && (
            <div className="rounded-lg border border-line bg-card p-5">
              <h2 className="font-semibold text-on-surface">Other sections found</h2>
              <p className="mt-1 text-xs text-on-surface-variant">
                Education, experience and projects vary too much to import safely, so they are shown here for
                you to copy into your profile yourself.
              </p>
              {sections.map((k) => (
                <div key={k} className="mt-3">
                  <h3 className="text-sm font-medium text-on-surface">{SECTION_LABELS[k]}</h3>
                  <pre className="mt-1 whitespace-pre-wrap text-sm text-on-surface-variant">{parsed.sections[k].join("\n")}</pre>
                </div>
              ))}
            </div>
          )}

          <label className="flex items-start gap-2 text-sm text-on-surface">
            <input type="checkbox" className="mt-1" checked={keepCopy} onChange={(e) => setKeepCopy(e.target.checked)} />
            <span>
              Also keep a copy of this CV's text in my account, so I can compare it with my tailored CVs.
              <span className="block text-xs text-on-surface-variant">
                Optional. Only you can see it, it replaces any earlier copy, and you can delete it here at any time.
                The file itself is never uploaded.
              </span>
            </span>
          </label>
          <button
            onClick={onImport}
            disabled={busy}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-60"
          >
            Import selected
          </button>
          {done && <p role="status" className="text-sm text-on-surface">{done} <Link to="/profile" className="text-primary hover:underline">View profile</Link></p>}
        </div>
      )}
    </div>
  );
}
