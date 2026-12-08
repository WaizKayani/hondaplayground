import { request } from "./api";

export function loadLearningData() {
  return request("/api/state");
}

function sessionBody(input) {
  const body = { ...(input || {}) };
  if (body.startsAt) {
    const parsed = new Date(body.startsAt);
    if (!Number.isNaN(parsed.getTime())) {
      body.startsAt = parsed.toISOString();
    }
  }
  return body;
}

export function createResource(projectId, input, actor) {
  return request("/api/resources", {
    method: "POST",
    body: JSON.stringify({ projectId, resource: input, actor }),
  });
}

export function updateResource(resourceId, input) {
  return request(`/api/resources/${encodeURIComponent(resourceId)}`, {
    method: "PATCH",
    body: JSON.stringify({ resource: input }),
  });
}

export function deleteResource(resourceId) {
  return request(`/api/resources/${encodeURIComponent(resourceId)}`, {
    method: "DELETE",
  });
}

export function createSession(projectId, input) {
  return request("/api/sessions", {
    method: "POST",
    body: JSON.stringify({ projectId, session: sessionBody(input) }),
  });
}

export function updateSession(sessionId, input) {
  return request(`/api/sessions/${encodeURIComponent(sessionId)}`, {
    method: "PATCH",
    body: JSON.stringify({ session: sessionBody(input) }),
  });
}

export function deleteSession(sessionId) {
  return request(`/api/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  });
}

export function setResourceCompletion(input) {
  return request("/api/progress", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function registerForSession(input) {
  return request("/api/registrations", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function cancelRegistration({ sessionId, participantId }) {
  const params = new URLSearchParams({
    sessionId: sessionId || "",
    participantId: participantId || "",
  });
  return request(`/api/registrations?${params.toString()}`, {
    method: "DELETE",
  });
}
