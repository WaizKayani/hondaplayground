"use client";

import { useEffect, useState } from "react";
import { DEMO_CONTRIBUTORS, RESOURCE_TYPES, SESSION_TYPES, AFFILIATIONS } from "../data/learning";
import {
  cancelRegistration,
  createResource,
  createSession,
  deleteResource,
  deleteSession,
  loadLearningData,
  registerForSession,
  setResourceCompletion,
  updateResource,
  updateSession,
} from "../lib/learning";
import {
  formatMinutes,
  isAcceptedMember,
  isDisplayableUrl,
  progressSummary,
  registrationBlockReason,
  seatsTaken,
  sessionsForParticipant,
  sortResources,
  splitSessions,
  teamProgress,
  toDatetimeLocalValue,
} from "../lib/learning-rules";

function AffiliationBadge({ affiliation }) {
  const isHonda = affiliation === "Honda";
  return (
    <span className={isHonda ? "badge badge-honda" : "badge badge-osu"}>
      {isHonda ? "Honda" : "OSU"}
    </span>
  );
}

function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Time not set";
  return date.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function nextOrder(resources) {
  const max = resources.reduce(
    (highest, item) => Math.max(highest, Number(item.order) || 0),
    0
  );
  return String(max + 1);
}

export default function LearningLab({
  project,
  mode,
  student,
  students = [],
  applications = [],
  onUpdated,
}) {
  const [ready, setReady] = useState(false);
  const [resources, setResources] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [progress, setProgress] = useState([]);
  const [now, setNow] = useState(null);
  const [notice, setNotice] = useState(null);
  const [contributorId, setContributorId] = useState(
    mode === "honda" ? DEMO_CONTRIBUTORS[0].id : student?.id || ""
  );
  const [resourceForm, setResourceForm] = useState(null);
  const [sessionForm, setSessionForm] = useState(null);
  const [editingResourceId, setEditingResourceId] = useState(null);
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  function applyLearningState(state) {
    setResources(state.resources || []);
    setSessions(state.sessions || []);
    setRegistrations(state.registrations || []);
    setProgress(state.progress || []);
  }

  async function reload() {
    const result = await loadLearningData();
    if (!result.ok) {
      setNotice({ type: "error", text: result.error });
      return result;
    }
    applyLearningState(result);
    return result;
  }

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    loadLearningData().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
      } else {
        applyLearningState(result);
      }
      setNow(Date.now());
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [project.id]);

  const isMember = isAcceptedMember(applications, project.id, student?.id);
  const canManage = mode === "honda" || isMember;
  const canTrack = mode === "student" && isMember;

  const contributorOptions =
    mode === "honda"
      ? DEMO_CONTRIBUTORS
      : [
          ...(student
            ? [
                {
                  id: student.id,
                  name: student.name,
                  affiliation: "OSU",
                  role: "Student on this project",
                  kind: "student",
                },
              ]
            : []),
          ...DEMO_CONTRIBUTORS.filter((person) => person.affiliation === "OSU"),
        ];

  const selectedContributor =
    contributorOptions.find((person) => person.id === contributorId) ||
    contributorOptions[0] ||
    null;

  const registrationParticipant =
    mode === "student"
      ? isMember && student
        ? {
            id: student.id,
            name: student.name,
            affiliation: "OSU",
            kind: "student",
          }
        : null
      : selectedContributor
        ? {
            id: selectedContributor.id,
            name: selectedContributor.name,
            affiliation: selectedContributor.affiliation,
            kind: "contributor",
          }
        : null;

  const projectResources = sortResources(
    resources.filter((item) => item && item.projectId === project.id)
  );
  const projectSessions = sessions.filter(
    (item) => item && item.projectId === project.id
  );
  const { upcoming, past } = splitSessions(projectSessions, now);
  const summary = progressSummary(
    resources,
    progress,
    student?.id,
    project.id
  );
  const mySessions = student
    ? sessionsForParticipant(sessions, registrations, student.id, project.id)
    : [];
  const members =
    mode === "honda"
      ? applications
          .filter(
            (app) =>
              app &&
              app.projectId === project.id &&
              app.status === "Accepted"
          )
          .reduce((list, app) => {
            if (list.some((item) => item.id === app.studentId)) return list;
            const match = students.find((item) => item.id === app.studentId);
            if (!match) return list;
            list.push({ ...match, example: Boolean(app.example) });
            return list;
          }, [])
      : [];
  const team = teamProgress(resources, progress, project.id, members);
  const showExample = [...projectResources, ...projectSessions].some(
    (item) => item.example
  );

  async function report(resultPromise, successText) {
    const result = await resultPromise;
    if (result?.state) {
      applyLearningState(result.state);
    } else {
      await reload();
    }
    if (onUpdated) onUpdated();
    if (!result.ok) {
      setNotice({ type: "error", text: result.error });
      return false;
    }
    setNotice({ type: "success", text: successText });
    return true;
  }

  function closeForms() {
    setResourceForm(null);
    setSessionForm(null);
    setEditingResourceId(null);
    setEditingSessionId(null);
  }

  function openAddResource() {
    closeForms();
    setResourceForm({
      title: "",
      description: "",
      type: "Article",
      url: "",
      estimatedMinutes: "30",
      order: nextOrder(projectResources),
    });
  }

  function openEditResource(resource) {
    closeForms();
    setEditingResourceId(resource.id);
    setResourceForm({
      title: resource.title || "",
      description: resource.description || "",
      type: RESOURCE_TYPES.includes(resource.type) ? resource.type : "Article",
      url: resource.url || "",
      estimatedMinutes: String(resource.estimatedMinutes ?? 30),
      order: String(resource.order ?? 1),
    });
  }

  function openAddSession() {
    const actor = selectedContributor;
    closeForms();
    setSessionForm({
      title: "",
      description: "",
      hostName: actor?.name || "",
      hostAffiliation: actor?.affiliation === "Honda" ? "Honda" : "OSU",
      startsAt: "",
      type: "Workshop",
      meetingUrl: "",
      capacity: "8",
    });
  }

  function openEditSession(session) {
    closeForms();
    setEditingSessionId(session.id);
    setSessionForm({
      title: session.title || "",
      description: session.description || "",
      hostName: session.hostName || "",
      hostAffiliation: session.hostAffiliation === "Honda" ? "Honda" : "OSU",
      startsAt: toDatetimeLocalValue(session.startsAt),
      type: SESSION_TYPES.includes(session.type) ? session.type : "Workshop",
      meetingUrl: session.meetingUrl || "",
      capacity: String(session.capacity ?? 8),
    });
  }

  async function saveResource(event) {
    event.preventDefault();
    if (!canManage) {
      setNotice({
        type: "error",
        text: "Only Honda contributors and accepted project members can change learning resources.",
      });
      return;
    }
    const result = editingResourceId
      ? updateResource(editingResourceId, resourceForm)
      : createResource(project.id, resourceForm, selectedContributor);
    if (
      await report(
        result,
        editingResourceId ? "Resource updated." : "Resource added."
      )
    ) {
      closeForms();
    }
  }

  async function saveSession(event) {
    event.preventDefault();
    if (!canManage) {
      setNotice({
        type: "error",
        text: "Only Honda contributors and accepted project members can change sessions.",
      });
      return;
    }
    const result = editingSessionId
      ? updateSession(editingSessionId, sessionForm)
      : createSession(project.id, sessionForm);
    if (
      await report(
        result,
        editingSessionId ? "Session updated." : "Session added."
      )
    ) {
      closeForms();
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || !canManage) return;
    const target = pendingDelete;
    const result =
      target.type === "resource"
        ? deleteResource(target.id)
        : deleteSession(target.id);
    setPendingDelete(null);
    await report(
      result,
      target.type === "resource" ? "Resource removed." : "Session removed."
    );
  }

  async function toggleResource(resource, completed) {
    if (!student) return;
    await report(
      setResourceCompletion({
        projectId: project.id,
        resourceId: resource.id,
        participantId: student.id,
        completed,
      }),
      completed ? "Resource marked complete." : "Resource marked incomplete."
    );
  }

  async function register(session) {
    if (!registrationParticipant) {
      setNotice({
        type: "error",
        text: "Session registration opens after Honda accepts you onto this project.",
      });
      return;
    }
    await report(
      registerForSession({
        sessionId: session.id,
        participant: registrationParticipant,
      }),
      "Registration saved."
    );
  }

  async function cancel(session) {
    if (!registrationParticipant) return;
    await report(
      cancelRegistration({
        sessionId: session.id,
        participantId: registrationParticipant.id,
      }),
      "Registration cancelled."
    );
  }

  function sessionAction(session) {
    if (!registrationParticipant || now === null) return { kind: "pending" };
    const mine = registrations.some(
      (item) =>
        item.sessionId === session.id &&
        item.participantId === registrationParticipant.id
    );
    if (mine) return { kind: "cancel" };
    const reason = registrationBlockReason(
      session,
      registrations,
      registrationParticipant.id,
      now
    );
    if (reason === "This session is full.") {
      return { kind: "disabled", label: "Session full" };
    }
    if (reason === "This session has already started.") {
      return { kind: "disabled", label: "Session ended" };
    }
    if (reason) return { kind: "disabled", label: reason };
    return { kind: "register" };
  }

  function rosterFor(sessionId) {
    return registrations
      .filter((item) => item.sessionId === sessionId)
      .map((item) => {
        const studentMatch =
          item.participantKind === "student"
            ? students.find((person) => person.id === item.participantId) ||
              (student && student.id === item.participantId ? student : null)
            : null;
        return {
          ...item,
          displayName: studentMatch?.name || item.participantName || "Participant",
        };
      });
  }

  if (!project) {
    return (
      <div className="empty-state">This project is no longer available.</div>
    );
  }

  if (!ready) {
    return <p className="muted">Loading learning lab...</p>;
  }

  return (
    <div className="lab-layout">
      <div className="lab-intro">
        <p>{project.description}</p>
        {Array.isArray(project.skills) && project.skills.length > 0 && (
          <p>
            <strong>Skills used on this project:</strong>{" "}
            {project.skills.join(", ")}
          </p>
        )}
        <p className="disclaimer">
          Preparation materials stay visible before you apply. Progress and
          session registration use the existing project team: a student joins
          when Honda accepts their application. Shared records are stored in
          PostgreSQL. The demo profile you select stays in this browser.
        </p>
        {mode === "student" && !isMember && (
          <div className="message message-info" role="status">
            You can review these materials before applying. After Honda accepts
            you, you can mark resources complete and register for sessions.
          </div>
        )}
        {canTrack && (
          <p className="disclaimer">
            Marking a resource complete only records that you finished it. It
            does not verify technical proficiency.
          </p>
        )}
        {canManage && (
          <p className="disclaimer">
            Accepted project members, Honda associates, and OSU faculty can add
            or edit materials in the contribute section below.
          </p>
        )}
        {showExample && (
          <p className="example-note">
            Items marked Example are sample data.
            {process.env.NEXT_PUBLIC_DISABLE_RESET === "true"
              ? ""
              : " Reset Demo restores them."}
          </p>
        )}
      </div>

      {notice && (
        <div
          className={`message${
            notice.type === "error"
              ? " message-error"
              : notice.type === "info"
                ? " message-info"
                : ""
          }`}
          role={notice.type === "error" ? "alert" : "status"}
        >
          {notice.text}
        </div>
      )}

      {pendingDelete && (
        <div className="message message-error" role="alert">
          <p>
            Remove “{pendingDelete.title}”?{" "}
            {pendingDelete.type === "resource"
              ? "Completion records for this resource will also be removed."
              : "Registrations for this session will also be removed."}
          </p>
          <div className="btn-group" style={{ marginTop: "0.75rem" }}>
            <button type="button" className="btn btn-danger" onClick={confirmDelete}>
              Remove
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setPendingDelete(null)}
            >
              Keep
            </button>
          </div>
        </div>
      )}


      {canManage && (
        <div className="lab-section">
          <h3 className="section-title">Contribute</h3>
          <p className="disclaimer">
            Honda associates and OSU students or faculty can add materials for
            this project. Choose the demo identity to record who contributed.
          </p>
          <div className="form-row" style={{ maxWidth: "420px" }}>
            <label className="form-label" htmlFor="lab-contributor">
              Contributing as
            </label>
            <select
              id="lab-contributor"
              value={selectedContributor?.id || ""}
              onChange={(event) => setContributorId(event.target.value)}
            >
              {contributorOptions.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name} · {person.affiliation}
                  {person.role ? ` · ${person.role}` : ""}
                </option>
              ))}
            </select>
          </div>
          {!resourceForm && !sessionForm && (
            <div className="btn-group" style={{ marginTop: "0.85rem" }}>
              <button type="button" className="btn" onClick={openAddResource}>
                Add resource
              </button>
              <button type="button" className="btn btn-secondary" onClick={openAddSession}>
                Add session
              </button>
            </div>
          )}
          {resourceForm && (
            <form className="form-grid" onSubmit={saveResource} style={{ marginTop: "0.85rem" }}>
              <h4 className="section-title">
                {editingResourceId ? "Edit resource" : "Add resource"}
              </h4>
              <div className="form-row">
                <label className="form-label" htmlFor="lab-resource-title">
                  Title
                </label>
                <input
                  id="lab-resource-title"
                  type="text"
                  maxLength={140}
                  value={resourceForm.title}
                  onChange={(event) =>
                    setResourceForm({ ...resourceForm, title: event.target.value })
                  }
                  required
                />
              </div>
              <div className="form-row">
                <label className="form-label" htmlFor="lab-resource-description">
                  Short description
                </label>
                <textarea
                  id="lab-resource-description"
                  maxLength={500}
                  value={resourceForm.description}
                  onChange={(event) =>
                    setResourceForm({
                      ...resourceForm,
                      description: event.target.value,
                    })
                  }
                  required
                />
              </div>
              <div className="form-row-2">
                <div className="form-row">
                  <label className="form-label" htmlFor="lab-resource-type">
                    Resource type
                  </label>
                  <select
                    id="lab-resource-type"
                    value={resourceForm.type}
                    onChange={(event) =>
                      setResourceForm({ ...resourceForm, type: event.target.value })
                    }
                  >
                    {RESOURCE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-row">
                  <label className="form-label" htmlFor="lab-resource-order">
                    Display order
                  </label>
                  <input
                    id="lab-resource-order"
                    type="number"
                    min="1"
                    max="999"
                    value={resourceForm.order}
                    onChange={(event) =>
                      setResourceForm({ ...resourceForm, order: event.target.value })
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-row-2">
                <div className="form-row">
                  <label className="form-label" htmlFor="lab-resource-url">
                    External link
                  </label>
                  <input
                    id="lab-resource-url"
                    type="url"
                    placeholder="https://"
                    value={resourceForm.url}
                    onChange={(event) =>
                      setResourceForm({ ...resourceForm, url: event.target.value })
                    }
                  />
                </div>
                <div className="form-row">
                  <label className="form-label" htmlFor="lab-resource-minutes">
                    Estimated minutes
                  </label>
                  <input
                    id="lab-resource-minutes"
                    type="number"
                    min="1"
                    max="600"
                    value={resourceForm.estimatedMinutes}
                    onChange={(event) =>
                      setResourceForm({
                        ...resourceForm,
                        estimatedMinutes: event.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
              <p className="example-note">
                Leave the link blank only when the description is the whole
                exercise. Placeholder links are rejected.
              </p>
              <div className="btn-group">
                <button type="submit" className="btn">
                  {editingResourceId ? "Save resource" : "Add resource"}
                </button>
                <button type="button" className="btn btn-outline" onClick={closeForms}>
                  Cancel
                </button>
              </div>
            </form>
          )}
          {sessionForm && (
            <form className="form-grid" onSubmit={saveSession} style={{ marginTop: "0.85rem" }}>
              <h4 className="section-title">
                {editingSessionId ? "Edit session" : "Add session"}
              </h4>
              <div className="form-row">
                <label className="form-label" htmlFor="lab-session-title">
                  Title
                </label>
                <input
                  id="lab-session-title"
                  type="text"
                  maxLength={140}
                  value={sessionForm.title}
                  onChange={(event) =>
                    setSessionForm({ ...sessionForm, title: event.target.value })
                  }
                  required
                />
              </div>
              <div className="form-row">
                <label className="form-label" htmlFor="lab-session-description">
                  Description
                </label>
                <textarea
                  id="lab-session-description"
                  maxLength={500}
                  value={sessionForm.description}
                  onChange={(event) =>
                    setSessionForm({
                      ...sessionForm,
                      description: event.target.value,
                    })
                  }
                  required
                />
              </div>
              <div className="form-row-2">
                <div className="form-row">
                  <label className="form-label" htmlFor="lab-session-host">
                    Host name
                  </label>
                  <input
                    id="lab-session-host"
                    type="text"
                    maxLength={140}
                    value={sessionForm.hostName}
                    onChange={(event) =>
                      setSessionForm({ ...sessionForm, hostName: event.target.value })
                    }
                    required
                  />
                </div>
                <div className="form-row">
                  <label className="form-label" htmlFor="lab-session-affiliation">
                    Host affiliation
                  </label>
                  <select
                    id="lab-session-affiliation"
                    value={sessionForm.hostAffiliation}
                    onChange={(event) =>
                      setSessionForm({
                        ...sessionForm,
                        hostAffiliation: event.target.value,
                      })
                    }
                  >
                    {AFFILIATIONS.map((affiliation) => (
                      <option key={affiliation} value={affiliation}>
                        {affiliation}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-row-2">
                <div className="form-row">
                  <label className="form-label" htmlFor="lab-session-when">
                    Date and time
                  </label>
                  <input
                    id="lab-session-when"
                    type="datetime-local"
                    value={sessionForm.startsAt}
                    onChange={(event) =>
                      setSessionForm({ ...sessionForm, startsAt: event.target.value })
                    }
                    required
                  />
                </div>
                <div className="form-row">
                  <label className="form-label" htmlFor="lab-session-type">
                    Session type
                  </label>
                  <select
                    id="lab-session-type"
                    value={sessionForm.type}
                    onChange={(event) =>
                      setSessionForm({ ...sessionForm, type: event.target.value })
                    }
                  >
                    {SESSION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-row-2">
                <div className="form-row">
                  <label className="form-label" htmlFor="lab-session-url">
                    Meeting link
                  </label>
                  <input
                    id="lab-session-url"
                    type="url"
                    placeholder="https://"
                    value={sessionForm.meetingUrl}
                    onChange={(event) =>
                      setSessionForm({
                        ...sessionForm,
                        meetingUrl: event.target.value,
                      })
                    }
                    required
                  />
                </div>
                <div className="form-row">
                  <label className="form-label" htmlFor="lab-session-capacity">
                    Capacity
                  </label>
                  <input
                    id="lab-session-capacity"
                    type="number"
                    min="1"
                    max="500"
                    value={sessionForm.capacity}
                    onChange={(event) =>
                      setSessionForm({
                        ...sessionForm,
                        capacity: event.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
              <div className="btn-group">
                <button type="submit" className="btn">
                  {editingSessionId ? "Save session" : "Add session"}
                </button>
                <button type="button" className="btn btn-outline" onClick={closeForms}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="lab-section">
        <h3 className="section-title">Learning resources</h3>
        {projectResources.length === 0 ? (
          <div className="empty-state">
            No learning resources yet. Honda and accepted OSU contributors can
            add preparation materials for this project.
          </div>
        ) : (
          <div className="lab-grid">
            {projectResources.map((resource, index) => {
              const complete = canTrack && summary.done.some((item) => item.id === resource.id);
              const linkOk = isDisplayableUrl(resource.url);
              return (
                <article
                  key={resource.id}
                  className={`lab-card${complete ? " lab-card-complete" : ""}`}
                >
                  <div className="lab-kicker">
                    <span className="badge">Lesson {index + 1}</span>
                    <span className="badge">{resource.type}</span>
                    {resource.example && <span className="badge badge-example">Example</span>}
                    {complete && <span className="badge badge-osu">Completed</span>}
                  </div>
                  <h4>{resource.title}</h4>
                  <p>{resource.description}</p>
                  <p className="meta-row">
                    <strong>Estimated time:</strong> {formatMinutes(resource.estimatedMinutes)}
                  </p>
                  {resource.addedByName && (
                    <p className="meta-row">
                      Added by {resource.addedByName}
                      {resource.addedByAffiliation
                        ? ` · ${resource.addedByAffiliation}`
                        : ""}
                    </p>
                  )}
                  <div className="btn-group">
                    {linkOk ? (
                      <a
                        className="btn btn-secondary btn-small"
                        href={resource.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open resource
                      </a>
                    ) : (
                      <span className="example-note">
                        {resource.url ? "Link unavailable" : "No external link"}
                      </span>
                    )}
                    {canManage && (
                      <>
                        <button
                          type="button"
                          className="btn btn-outline btn-small"
                          onClick={() => openEditResource(resource)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-small"
                          onClick={() =>
                            setPendingDelete({
                              type: "resource",
                              id: resource.id,
                              title: resource.title,
                            })
                          }
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                  {canTrack && (
                    <label className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={complete}
                        onChange={(event) =>
                          toggleResource(resource, event.target.checked)
                        }
                      />
                      {complete ? "Completed" : "Mark complete"}
                    </label>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="lab-section">
        <h3 className="section-title">Training and mentoring</h3>
        {mode === "student" && !isMember && (
          <p className="disclaimer">
            Upcoming sessions are visible while you prepare. Registration opens
            after you join the project team.
          </p>
        )}
        {projectSessions.length === 0 ? (
          <div className="empty-state">No training sessions scheduled.</div>
        ) : (
          <>
            <SessionGroup
              title="Upcoming sessions"
              sessions={upcoming}
              emptyLabel="No upcoming sessions."
              rosterFor={rosterFor}
              sessionAction={sessionAction}
              onRegister={register}
              onCancel={cancel}
              canManage={canManage}
              registrationParticipant={registrationParticipant}
              registrations={registrations}
              onEdit={openEditSession}
              onDelete={(session) =>
                setPendingDelete({
                  type: "session",
                  id: session.id,
                  title: session.title,
                })
              }
            />
            {past.length > 0 && (
              <SessionGroup
                title="Past sessions"
                sessions={past}
                emptyLabel=""
                rosterFor={rosterFor}
                sessionAction={sessionAction}
                onRegister={register}
                onCancel={cancel}
                canManage={canManage}
                registrationParticipant={registrationParticipant}
                registrations={registrations}
                onEdit={openEditSession}
                onDelete={(session) =>
                  setPendingDelete({
                    type: "session",
                    id: session.id,
                    title: session.title,
                  })
                }
              />
            )}
          </>
        )}
      </div>

      {canTrack && (
        <div className="lab-section">
          <h3 className="section-title">Your progress</h3>
          {summary.total === 0 ? (
            <div className="empty-state">
              No resources to track yet. Progress will appear after resources
              are added.
            </div>
          ) : (
            <>
              <p>
                <strong>
                  {summary.completed} of {summary.total} resources marked
                  complete ({summary.percent}%)
                </strong>
              </p>
              <div
                className="progress-track"
                role="progressbar"
                aria-valuenow={summary.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Resources marked complete"
              >
                <div
                  className="progress-fill"
                  style={{ width: `${summary.percent}%` }}
                />
              </div>
              <p className="disclaimer">
                This percentage is the share of resources you marked complete.
                It is not a proficiency score.
              </p>
              <h4 className="section-title">Still to do</h4>
              {summary.remaining.length === 0 ? (
                <p className="muted">All current resources are marked complete.</p>
              ) : (
                <ul className="plain-list">
                  {summary.remaining.map((item) => (
                    <li key={item.id}>{item.title}</li>
                  ))}
                </ul>
              )}
              <h4 className="section-title">Completed</h4>
              {summary.done.length === 0 ? (
                <p className="muted">No resources marked complete yet.</p>
              ) : (
                <ul className="plain-list">
                  {summary.done.map((item) => (
                    <li key={item.id}>{item.title}</li>
                  ))}
                </ul>
              )}
            </>
          )}
          <h4 className="section-title">Registered sessions</h4>
          {mySessions.length === 0 ? (
            <p className="muted">You are not registered for a session on this project.</p>
          ) : (
            <ul className="plain-list">
              {mySessions.map((session) => (
                <li key={session.id}>
                  {session.title} · {formatWhen(session.startsAt)} ·{" "}
                  {session.hostAffiliation}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {mode === "honda" && (
        <div className="lab-section">
          <h3 className="section-title">Team learning progress</h3>
          <p className="disclaimer">
            Counts come from resources each accepted student marked complete.
            They do not verify technical proficiency. Honda associates and OSU
            faculty who register appear on the session roster and are not added
            to the project team.
          </p>
          {members.length === 0 ? (
            <div className="empty-state">
              No accepted students yet. Accept an application to see learning
              progress here.
            </div>
          ) : team.totalResources === 0 ? (
            <div className="empty-state">
              No resources to track yet. Add resources before progress can be
              calculated.
            </div>
          ) : (
            <>
              <p>
                <strong>
                  Overall: {team.completed} of {team.possible} resource
                  completions across {members.length} participant
                  {members.length === 1 ? "" : "s"} ({team.percent}%)
                </strong>
              </p>
              <div
                className="progress-track"
                role="progressbar"
                aria-valuenow={team.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Team resources marked complete"
              >
                <div
                  className="progress-fill"
                  style={{ width: `${team.percent}%` }}
                />
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Participant</th>
                      <th>Resources completed</th>
                      <th>Progress</th>
                      <th>Session registrations</th>
                    </tr>
                  </thead>
                  <tbody>
                    {team.rows.map((row) => {
                      const registered = sessionsForParticipant(
                        sessions,
                        registrations,
                        row.member.id,
                        project.id
                      );
                      return (
                        <tr key={row.member.id}>
                          <td>
                            {row.member.name}
                            {row.member.example && (
                              <div className="example-note">Example</div>
                            )}
                            <div className="meta-row">{row.member.major}</div>
                          </td>
                          <td>
                            {row.completed} of {row.total}
                          </td>
                          <td>{row.percent}%</td>
                          <td>
                            {registered.length === 0
                              ? "None"
                              : registered.map((session) => session.title).join(", ")}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SessionGroup({
  title,
  sessions,
  emptyLabel,
  rosterFor,
  sessionAction,
  onRegister,
  onCancel,
  canManage,
  registrationParticipant,
  registrations,
  onEdit,
  onDelete,
}) {
  return (
    <div style={{ marginBottom: "1rem" }}>
      <h4 className="section-title">{title}</h4>
      {sessions.length === 0 ? (
        emptyLabel ? <p className="muted">{emptyLabel}</p> : null
      ) : (
        <div className="session-list">
          {sessions.map((session) => {
            const taken = seatsTaken(session.id, registrations);
            const capacity = Number(session.capacity);
            const action = sessionAction(session);
            const roster = rosterFor(session.id);
            const showActions =
              action.kind === "register" ||
              action.kind === "cancel" ||
              action.kind === "disabled" ||
              canManage;
            return (
              <article key={session.id} className="lab-card">
                <div className="lab-kicker">
                  <span className="badge">{session.type}</span>
                  <AffiliationBadge affiliation={session.hostAffiliation} />
                  {session.example && <span className="badge badge-example">Example</span>}
                </div>
                <h4>{session.title}</h4>
                <p>{session.description}</p>
                <p className="meta-row">
                  <strong>Host:</strong> {session.hostName || "Host not listed"}
                </p>
                <p className="meta-row">
                  <strong>When:</strong> {formatWhen(session.startsAt)}
                </p>
                <p className="meta-row">
                  <strong>Seats:</strong>{" "}
                  {Number.isInteger(capacity) && capacity > 0
                    ? `${taken} of ${capacity} filled`
                    : "Capacity unavailable"}
                </p>
                {roster.length > 0 && (
                  <p className="meta-row">
                    <strong>Registered:</strong>{" "}
                    {roster
                      .map(
                        (person) =>
                          `${person.displayName} (${person.participantAffiliation}${
                            person.example ? ", example" : ""
                          })`
                      )
                      .join(", ")}
                  </p>
                )}
                {showActions && (
                <div className="btn-group">
                  {action.kind === "register" && (
                    <button type="button" className="btn btn-small" onClick={() => onRegister(session)}>
                      {registrationParticipant?.kind === "contributor"
                        ? `Register as ${registrationParticipant.name}`
                        : "Register"}
                    </button>
                  )}
                  {action.kind === "cancel" && (
                    <button
                      type="button"
                      className="btn btn-outline btn-small"
                      onClick={() => onCancel(session)}
                    >
                      Cancel registration
                    </button>
                  )}
                  {action.kind === "disabled" && (
                    <button type="button" className="btn btn-small" disabled>
                      {action.label}
                    </button>
                  )}
                  {canManage && (
                    <>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => onEdit(session)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-small"
                        onClick={() => onDelete(session)}
                      >
                        Remove
                      </button>
                    </>
                  )}
                </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
