import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import {
  type Certification,
  type Education,
  type Profile,
  type CandidateProject,
  type Skill,
  type WorkExperience,
  deleteCertification,
  deleteEducation,
  deleteProject,
  deleteSkill,
  deleteWorkExperience,
  getProfile,
  listCertifications,
  listEducation,
  listProjects,
  listSkills,
  listWorkExperience,
  upsertCertification,
  upsertEducation,
  upsertProfile,
  upsertProject,
  upsertSkill,
  upsertWorkExperience,
  AVAILABILITY_OPTIONS,
  WORK_ARRANGEMENT_OPTIONS,
  WORK_AUTHORISATION_OPTIONS,
} from "../../lib/profile";

type SectionKey = "education" | "work_experience" | "skills" | "certifications" | "projects";

function emptyRow(profileId: string, section: SectionKey) {
  switch (section) {
    case "education":
      return {
        profile_id: profileId,
        institution: "",
        qualification: "",
        field_of_study: "",
        start_date: "",
        end_date: "",
        is_current: false,
        notes: "",
      } as Partial<Education>;
    case "work_experience":
      return {
        profile_id: profileId,
        employer: "",
        job_title: "",
        start_date: "",
        end_date: "",
        is_current: false,
        description: "",
      } as Partial<WorkExperience>;
    case "skills":
      return { profile_id: profileId, name: "", category: "", proficiency: "" } as Partial<Skill>;
    case "certifications":
      return {
        profile_id: profileId,
        name: "",
        issuer: "",
        issue_date: "",
        credential_url: "",
      } as Partial<Certification>;
    case "projects":
      return {
        profile_id: profileId,
        name: "",
        description: "",
        repo_url: "",
        live_url: "",
      } as Partial<CandidateProject>;
  }
}

export function ProfileScreen() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [education, setEducation] = useState<Education[]>([]);
  const [work, setWork] = useState<WorkExperience[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [certs, setCerts] = useState<Certification[]>([]);
  const [projects, setProjects] = useState<CandidateProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageIsError, setMessageIsError] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [p, edu, w, s, c, proj] = await Promise.all([
        getProfile(user.id),
        listEducation(user.id),
        listWorkExperience(user.id),
        listSkills(user.id),
        listCertifications(user.id),
        listProjects(user.id),
      ]);
      const ensuredProfile =
        p ??
        (await upsertProfile({
          id: user.id,
          full_name: user.user_metadata?.full_name ?? "",
        }));
      setProfile(ensuredProfile);
      setEducation(edu);
      setWork(w);
      setSkills(s);
      setCerts(c);
      setProjects(proj);
      setLoading(false);
    })();
  }, [user]);

  async function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    setMessage(null);
    setMessageIsError(false);
    try {
      const saved = await upsertProfile(profile);
      setProfile(saved);
      setMessage("Profile saved.");
    } catch (err) {
      setMessageIsError(true);
      setMessage(
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Something went wrong saving your profile — please try again."
      );
    } finally {
      setSavingProfile(false);
    }
  }

  if (loading || !profile || !user) {
    return <p className="text-on-surface-variant">Loading your profile…</p>;
  }

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">Your profile</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          This is your master record — the single source of truth every tailored CV is built from.
          Nothing here is invented for you; what you don't enter, we don't claim.
        </p>
        <Link to="/profile/import" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">
          Import from an existing CV (PDF or Word)
        </Link>
      </div>

      <form onSubmit={handleProfileSubmit} className="rounded-lg border border-line bg-card p-5">
        <h2 className="font-semibold text-on-surface">Basic details</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field label="Full name">
            <input
              className="input"
              value={profile.full_name}
              onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
              required
            />
          </Field>
          <Field label="Target role">
            <input
              className="input"
              value={profile.target_role ?? ""}
              placeholder="e.g. Junior Software Developer"
              onChange={(e) => setProfile({ ...profile, target_role: e.target.value })}
            />
          </Field>
          <Field label="Phone">
            <input
              className="input"
              value={profile.phone ?? ""}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            />
          </Field>
          <Field label="Location">
            <input
              className="input"
              value={profile.location ?? ""}
              onChange={(e) => setProfile({ ...profile, location: e.target.value })}
            />
          </Field>
          <Field label="LinkedIn URL">
            <input
              className="input"
              value={profile.linkedin_url ?? ""}
              onChange={(e) => setProfile({ ...profile, linkedin_url: e.target.value })}
            />
          </Field>
          <Field label="GitHub URL">
            <input
              className="input"
              value={profile.github_url ?? ""}
              onChange={(e) => setProfile({ ...profile, github_url: e.target.value })}
            />
          </Field>
          <Field label="Portfolio URL">
            <input
              className="input"
              value={profile.portfolio_url ?? ""}
              onChange={(e) => setProfile({ ...profile, portfolio_url: e.target.value })}
            />
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Summary">
            <textarea
              className="input"
              rows={3}
              value={profile.summary ?? ""}
              onChange={(e) => setProfile({ ...profile, summary: e.target.value })}
            />
          </Field>
        </div>
        {message && (
          <p className={`mt-3 text-sm ${messageIsError ? "text-danger" : "text-primary"}`}>
            {message}
          </p>
        )}
        <button
          type="submit"
          disabled={savingProfile}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-60"
        >
          {savingProfile ? "Saving…" : "Save basic details"}
        </button>
      </form>

      <form onSubmit={handleProfileSubmit} className="rounded-lg border border-line bg-card p-5">
        <h2 className="font-semibold text-on-surface">Job preferences</h2>
        <p className="mt-1 text-xs text-on-surface-variant">
          Optional. Used to answer common application questions accurately. Nothing is shared with anyone.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field label="Availability">
            <select
              className="input"
              value={profile.availability ?? ""}
              onChange={(e) => setProfile({ ...profile, availability: e.target.value })}
            >
              <option value="">Not set</option>
              {AVAILABILITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          {profile.availability === "from_date" && (
            <Field label="Available from">
              <input
                type="date"
                className="input"
                value={profile.available_from ?? ""}
                onChange={(e) => setProfile({ ...profile, available_from: e.target.value })}
              />
            </Field>
          )}
          <Field label="Work arrangement">
            <select
              className="input"
              value={profile.work_arrangement ?? ""}
              onChange={(e) => setProfile({ ...profile, work_arrangement: e.target.value })}
            >
              <option value="">Not set</option>
              {WORK_ARRANGEMENT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Preferred locations">
            <input
              className="input"
              value={profile.preferred_locations ?? ""}
              placeholder="e.g. Johannesburg, Pretoria, remote"
              onChange={(e) => setProfile({ ...profile, preferred_locations: e.target.value })}
            />
          </Field>
          <Field label="Work authorisation">
            <select
              className="input"
              value={profile.work_authorisation ?? ""}
              onChange={(e) => setProfile({ ...profile, work_authorisation: e.target.value })}
            >
              <option value="">Not set</option>
              {WORK_AUTHORISATION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
        </div>
        <button
          type="submit"
          disabled={savingProfile}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-60"
        >
          {savingProfile ? "Saving…" : "Save job preferences"}
        </button>
      </form>

      <RepeatableSection
        title="Education"
        rows={education}
        setRows={setEducation}
        profileId={user.id}
        section="education"
        upsert={upsertEducation}
        remove={deleteEducation}
        renderFields={(row, onChange) => (
          <>
            <Field label="Institution">
              <input
                className="input"
                value={row.institution ?? ""}
                onChange={(e) => onChange({ ...row, institution: e.target.value })}
              />
            </Field>
            <Field label="Qualification">
              <input
                className="input"
                value={row.qualification ?? ""}
                onChange={(e) => onChange({ ...row, qualification: e.target.value })}
              />
            </Field>
            <Field label="Field of study">
              <input
                className="input"
                value={row.field_of_study ?? ""}
                onChange={(e) => onChange({ ...row, field_of_study: e.target.value })}
              />
            </Field>
            <Field label="Start date">
              <input
                type="date"
                className="input"
                value={row.start_date ?? ""}
                onChange={(e) => onChange({ ...row, start_date: e.target.value })}
              />
            </Field>
            <Field label="End date">
              <input
                type="date"
                className="input"
                value={row.end_date ?? ""}
                disabled={row.is_current}
                onChange={(e) => onChange({ ...row, end_date: e.target.value })}
              />
            </Field>
            <Field label="Currently studying">
              <input
                type="checkbox"
                checked={row.is_current ?? false}
                onChange={(e) => onChange({ ...row, is_current: e.target.checked })}
              />
            </Field>
          </>
        )}
        summaryLine={(row) => `${row.qualification || "Untitled qualification"} — ${row.institution || "—"}`}
      />

      <RepeatableSection
        title="Work experience"
        rows={work}
        setRows={setWork}
        profileId={user.id}
        section="work_experience"
        upsert={upsertWorkExperience}
        remove={deleteWorkExperience}
        renderFields={(row, onChange) => (
          <>
            <Field label="Employer">
              <input
                className="input"
                value={row.employer ?? ""}
                onChange={(e) => onChange({ ...row, employer: e.target.value })}
              />
            </Field>
            <Field label="Job title">
              <input
                className="input"
                value={row.job_title ?? ""}
                onChange={(e) => onChange({ ...row, job_title: e.target.value })}
              />
            </Field>
            <Field label="Start date">
              <input
                type="date"
                className="input"
                value={row.start_date ?? ""}
                onChange={(e) => onChange({ ...row, start_date: e.target.value })}
              />
            </Field>
            <Field label="End date">
              <input
                type="date"
                className="input"
                value={row.end_date ?? ""}
                disabled={row.is_current}
                onChange={(e) => onChange({ ...row, end_date: e.target.value })}
              />
            </Field>
            <Field label="Currently working here">
              <input
                type="checkbox"
                checked={row.is_current ?? false}
                onChange={(e) => onChange({ ...row, is_current: e.target.checked })}
              />
            </Field>
            <Field label="Description" full>
              <textarea
                className="input"
                rows={3}
                value={row.description ?? ""}
                onChange={(e) => onChange({ ...row, description: e.target.value })}
              />
            </Field>
          </>
        )}
        summaryLine={(row) => `${row.job_title || "Untitled role"} — ${row.employer || "—"}`}
      />

      <RepeatableSection
        title="Skills"
        rows={skills}
        setRows={setSkills}
        profileId={user.id}
        section="skills"
        upsert={upsertSkill}
        remove={deleteSkill}
        renderFields={(row, onChange) => (
          <>
            <Field label="Skill">
              <input
                className="input"
                value={row.name ?? ""}
                onChange={(e) => onChange({ ...row, name: e.target.value })}
              />
            </Field>
            <Field label="Category">
              <input
                className="input"
                placeholder="e.g. Languages, Tools, Soft skills"
                value={row.category ?? ""}
                onChange={(e) => onChange({ ...row, category: e.target.value })}
              />
            </Field>
            <Field label="Proficiency">
              <select
                className="input"
                value={row.proficiency ?? ""}
                onChange={(e) => onChange({ ...row, proficiency: e.target.value })}
              >
                <option value="">Select…</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </Field>
          </>
        )}
        summaryLine={(row) => row.name || "Untitled skill"}
      />

      <RepeatableSection
        title="Certifications"
        rows={certs}
        setRows={setCerts}
        profileId={user.id}
        section="certifications"
        upsert={upsertCertification}
        remove={deleteCertification}
        renderFields={(row, onChange) => (
          <>
            <Field label="Name">
              <input
                className="input"
                value={row.name ?? ""}
                onChange={(e) => onChange({ ...row, name: e.target.value })}
              />
            </Field>
            <Field label="Issuer">
              <input
                className="input"
                value={row.issuer ?? ""}
                onChange={(e) => onChange({ ...row, issuer: e.target.value })}
              />
            </Field>
            <Field label="Issue date">
              <input
                type="date"
                className="input"
                value={row.issue_date ?? ""}
                onChange={(e) => onChange({ ...row, issue_date: e.target.value })}
              />
            </Field>
            <Field label="Credential URL">
              <input
                className="input"
                value={row.credential_url ?? ""}
                onChange={(e) => onChange({ ...row, credential_url: e.target.value })}
              />
            </Field>
          </>
        )}
        summaryLine={(row) => row.name || "Untitled certification"}
      />

      <RepeatableSection
        title="Projects"
        rows={projects}
        setRows={setProjects}
        profileId={user.id}
        section="projects"
        upsert={upsertProject}
        remove={deleteProject}
        renderFields={(row, onChange) => (
          <>
            <Field label="Name">
              <input
                className="input"
                value={row.name ?? ""}
                onChange={(e) => onChange({ ...row, name: e.target.value })}
              />
            </Field>
            <Field label="Repo URL">
              <input
                className="input"
                value={row.repo_url ?? ""}
                onChange={(e) => onChange({ ...row, repo_url: e.target.value })}
              />
            </Field>
            <Field label="Live URL">
              <input
                className="input"
                value={row.live_url ?? ""}
                onChange={(e) => onChange({ ...row, live_url: e.target.value })}
              />
            </Field>
            <Field label="Description" full>
              <textarea
                className="input"
                rows={3}
                value={row.description ?? ""}
                onChange={(e) => onChange({ ...row, description: e.target.value })}
              />
            </Field>
          </>
        )}
        summaryLine={(row) => row.name || "Untitled project"}
      />
    </div>
  );
}

function Field({
  label,
  children,
  full,
}: {
  label: string;
  children: React.ReactNode;
  full?: boolean;
}) {
  return (
    <label className={`block text-sm ${full ? "md:col-span-2" : ""}`}>
      <span className="font-medium text-on-surface">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function RepeatableSection<T extends { id?: string; profile_id: string }>({
  title,
  rows,
  setRows,
  profileId,
  section,
  upsert,
  remove,
  renderFields,
  summaryLine,
}: {
  title: string;
  rows: T[];
  setRows: (rows: T[]) => void;
  profileId: string;
  section: SectionKey;
  upsert: (row: Partial<T> & { profile_id: string }) => Promise<unknown>;
  remove: (id: string) => Promise<void>;
  renderFields: (row: Partial<T>, onChange: (row: Partial<T>) => void) => React.ReactNode;
  summaryLine: (row: T) => string;
}) {
  const [drafts, setDrafts] = useState<Record<number, Partial<T>>>({});
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [adding, setAdding] = useState(false);
  const [newRow, setNewRow] = useState<Partial<T>>(() => emptyRow(profileId, section) as Partial<T>);
  const [error, setError] = useState<string | null>(null);

  function draftFor(index: number, row: T): Partial<T> {
    return drafts[index] ?? row;
  }

  function describeError(err: unknown): string {
    if (err && typeof err === "object" && "message" in err) {
      return String((err as { message: unknown }).message);
    }
    return "Something went wrong saving this — please try again.";
  }

  async function handleSave(index: number, row: T) {
    setError(null);
    try {
      const updated = { ...draftFor(index, row), id: row.id, profile_id: profileId };
      const saved = (await upsert(updated as Partial<T> & { profile_id: string })) as T;
      const next = [...rows];
      next[index] = saved;
      setRows(next);
      setDrafts((d) => ({ ...d, [index]: saved }));
    } catch (err) {
      setError(describeError(err));
    }
  }

  async function handleDelete(index: number, row: T) {
    setError(null);
    try {
      if (row.id) await remove(row.id);
      setRows(rows.filter((_, i) => i !== index));
    } catch (err) {
      setError(describeError(err));
    }
  }

  async function handleAdd() {
    setError(null);
    try {
      const saved = (await upsert({ ...newRow, profile_id: profileId } as Partial<T> & {
        profile_id: string;
      })) as T;
      setRows([...rows, saved]);
      setNewRow(emptyRow(profileId, section) as Partial<T>);
      setAdding(false);
    } catch (err) {
      setError(describeError(err));
    }
  }

  return (
    <div className="rounded-lg border border-line bg-card p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-on-surface">{title}</h2>
        <button
          onClick={() => setAdding((a) => !a)}
          className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container"
        >
          {adding ? "Cancel" : `+ Add ${title.toLowerCase().replace(/s$/, "")}`}
        </button>
      </div>

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      {adding && (
        <div className="mt-4 grid gap-4 border-b border-line pb-4 md:grid-cols-2">
          {renderFields(newRow, setNewRow)}
          <div className="md:col-span-2">
            <button
              onClick={handleAdd}
              className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {rows.length === 0 && !adding && (
        <p className="mt-3 text-sm text-on-surface-variant">Nothing added yet.</p>
      )}

      <ul className="mt-3 divide-y divide-line">
        {rows.map((row, index) => (
          <li key={row.id ?? index} className="py-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-on-surface">{summaryLine(row)}</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setExpanded((e) => ({ ...e, [index]: !e[index] }))}
                  className="text-sm font-medium text-primary"
                >
                  {expanded[index] ? "Close" : "Edit"}
                </button>
                <button
                  onClick={() => handleDelete(index, row)}
                  className="text-sm font-medium text-danger"
                >
                  Delete
                </button>
              </div>
            </div>
            {expanded[index] && (
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {renderFields(draftFor(index, row), (updated) =>
                  setDrafts((d) => ({ ...d, [index]: updated }))
                )}
                <div className="md:col-span-2">
                  <button
                    onClick={() => handleSave(index, row)}
                    className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
                  >
                    Save changes
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
