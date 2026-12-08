export async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      ...options,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
  } catch {
    return { ok: false, error: "Could not reach the server." };
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    return { ok: false, error: data.error || "Request failed." };
  }
  return { ok: true, ...data };
}

export function loadState() {
  return request("/api/state");
}

export function createStudent(student) {
  return request("/api/students", {
    method: "POST",
    body: JSON.stringify(student),
  });
}

export function createProject(project) {
  return request("/api/projects", {
    method: "POST",
    body: JSON.stringify(project),
  });
}

export function updateProject(id, project) {
  return request(`/api/projects/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(project),
  });
}

export function setProjectStatus(id, status) {
  return request(`/api/projects/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ statusOnly: true, status }),
  });
}

export function createApplication(application) {
  return request("/api/applications", {
    method: "POST",
    body: JSON.stringify(application),
  });
}

export function setApplicationStatus(id, status) {
  return request(`/api/applications/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function resetDemo() {
  return request("/api/reset", { method: "POST" });
}
