import {
  DEFAULT_PROGRESS,
  DEFAULT_REGISTRATIONS,
  DEFAULT_RESOURCES,
  DEFAULT_SESSIONS,
} from "../data/learning";
import { isAcceptedMember, registrationBlockReason, validateResourceInput, validateSessionInput } from "./learning-rules";
import { LEARNING_KEYS, createId, getApplications } from "./storage";

function isBrowser() {
  return typeof window !== "undefined";
}

function safeParse(value, fallback) {
  try {
    if (value === null || value === undefined) return fallback;
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function copyList(list) {
  return (list || []).map((item) => ({ ...item }));
}

function readList(key, fallback) {
  if (!isBrowser()) return copyList(fallback);
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return copyList(fallback);
    }
    const parsed = safeParse(stored, null);
    if (!Array.isArray(parsed)) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return copyList(fallback);
    }
    return parsed;
  } catch {
    return copyList(fallback);
  }
}

function writeList(key, list) {
  if (!isBrowser()) return;
  localStorage.setItem(key, JSON.stringify(list));
}

export function getResources() {
  return readList(LEARNING_KEYS.resources, DEFAULT_RESOURCES);
}

export function getSessions() {
  return readList(LEARNING_KEYS.sessions, DEFAULT_SESSIONS);
}

export function getProgress() {
  return readList(LEARNING_KEYS.progress, DEFAULT_PROGRESS);
}

export function getRegistrations() {
  return readList(LEARNING_KEYS.registrations, DEFAULT_REGISTRATIONS);
}

function saveResources(resources) {
  writeList(LEARNING_KEYS.resources, resources);
}

function saveSessions(sessions) {
  writeList(LEARNING_KEYS.sessions, sessions);
}

function saveProgress(progress) {
  writeList(LEARNING_KEYS.progress, progress);
}

function saveRegistrations(registrations) {
  writeList(LEARNING_KEYS.registrations, registrations);
}

export function createResource(projectId, input, actor) {
  if (!projectId) return { ok: false, error: "Project not found." };
  const validated = validateResourceInput(input);
  if (!validated.ok) return validated;

  const resources = getResources();
  const resource = {
    id: createId("res"),
    projectId,
    ...validated.value,
    addedById: actor?.id || "",
    addedByName: String(actor?.name || "Contributor").trim() || "Contributor",
    addedByAffiliation: actor?.affiliation === "Honda" ? "Honda" : "OSU",
    addedByRole: actor?.role || "",
    createdAt: new Date().toISOString(),
  };
  const updated = [...resources, resource];
  saveResources(updated);
  return { ok: true, resource };
}

export function updateResource(resourceId, input) {
  const resources = getResources();
  const existing = resources.find((item) => item.id === resourceId);
  if (!existing) {
    return { ok: false, error: "That resource is no longer available." };
  }
  const validated = validateResourceInput(input);
  if (!validated.ok) return validated;
  const updated = resources.map((item) =>
    item.id === resourceId ? { ...item, ...validated.value } : item
  );
  saveResources(updated);
  return { ok: true };
}

export function deleteResource(resourceId) {
  const resources = getResources();
  if (!resources.some((item) => item.id === resourceId)) {
    return { ok: false, error: "That resource is no longer available." };
  }
  saveResources(resources.filter((item) => item.id !== resourceId));
  saveProgress(getProgress().filter((item) => item.resourceId !== resourceId));
  return { ok: true };
}

export function createSession(projectId, input) {
  if (!projectId) return { ok: false, error: "Project not found." };
  const validated = validateSessionInput(input);
  if (!validated.ok) return validated;
  const sessions = getSessions();
  const session = {
    id: createId("ses"),
    projectId,
    ...validated.value,
    createdAt: new Date().toISOString(),
  };
  saveSessions([...sessions, session]);
  return { ok: true, session };
}

export function updateSession(sessionId, input) {
  const sessions = getSessions();
  const existing = sessions.find((item) => item.id === sessionId);
  if (!existing) {
    return { ok: false, error: "That session is no longer available." };
  }
  const validated = validateSessionInput(input);
  if (!validated.ok) return validated;
  saveSessions(
    sessions.map((item) =>
      item.id === sessionId ? { ...item, ...validated.value } : item
    )
  );
  return { ok: true };
}

export function deleteSession(sessionId) {
  const sessions = getSessions();
  if (!sessions.some((item) => item.id === sessionId)) {
    return { ok: false, error: "That session is no longer available." };
  }
  saveSessions(sessions.filter((item) => item.id !== sessionId));
  saveRegistrations(
    getRegistrations().filter((item) => item.sessionId !== sessionId)
  );
  return { ok: true };
}

export function setResourceCompletion({
  projectId,
  resourceId,
  participantId,
  completed,
}) {
  if (!participantId) {
    return {
      ok: false,
      error: "Select a student profile before tracking progress.",
    };
  }
  if (!isAcceptedMember(getApplications(), projectId, participantId)) {
    return {
      ok: false,
      error: "Progress tracking opens after Honda accepts you onto this project.",
    };
  }

  const resource = getResources().find(
    (item) => item.id === resourceId && item.projectId === projectId
  );
  if (!resource) {
    return { ok: false, error: "That resource is no longer available." };
  }

  const progress = getProgress();
  const index = progress.findIndex(
    (item) =>
      item.projectId === projectId &&
      item.resourceId === resourceId &&
      item.participantId === participantId
  );
  const nextRecord = {
    id: index === -1 ? createId("prog") : progress[index].id,
    projectId,
    resourceId,
    participantId,
    completed: Boolean(completed),
    updatedAt: new Date().toISOString(),
  };
  const updated =
    index === -1
      ? [...progress, nextRecord]
      : progress.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...nextRecord } : item
        );
  saveProgress(updated);
  return { ok: true };
}

export function registerForSession({ sessionId, participant }) {
  const session = getSessions().find((item) => item.id === sessionId);
  if (!session) {
    return { ok: false, error: "That session is no longer available." };
  }
  if (!participant?.id || !String(participant.name || "").trim()) {
    return { ok: false, error: "Choose who is registering." };
  }
  if (
    participant.kind === "student" &&
    !isAcceptedMember(getApplications(), session.projectId, participant.id)
  ) {
    return {
      ok: false,
      error: "Session registration opens after Honda accepts you onto this project.",
    };
  }

  const registrations = getRegistrations();
  const reason = registrationBlockReason(
    session,
    registrations,
    participant.id,
    Date.now()
  );
  if (reason) return { ok: false, error: reason };

  const registration = {
    id: createId("reg"),
    sessionId: session.id,
    projectId: session.projectId,
    participantId: participant.id,
    participantName: String(participant.name).trim(),
    participantAffiliation: participant.affiliation === "Honda" ? "Honda" : "OSU",
    participantKind: participant.kind === "student" ? "student" : "contributor",
    registeredAt: new Date().toISOString(),
  };
  saveRegistrations([...registrations, registration]);
  return { ok: true };
}

export function cancelRegistration({ sessionId, participantId }) {
  const registrations = getRegistrations();
  const exists = registrations.some(
    (item) => item.sessionId === sessionId && item.participantId === participantId
  );
  if (!exists) {
    return { ok: false, error: "You are not registered for this session." };
  }
  saveRegistrations(
    registrations.filter(
      (item) =>
        !(item.sessionId === sessionId && item.participantId === participantId)
    )
  );
  return { ok: true };
}
