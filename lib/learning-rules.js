import {
  AFFILIATIONS,
  RESOURCE_TYPES,
  SESSION_TYPES,
} from "../data/learning";

const TITLE_MAX = 140;
const DESCRIPTION_MAX = 500;

function isBlockedHost(hostname) {
  const host = String(hostname || "")
    .toLowerCase()
    .replace(/\.$/, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (
    host === "example.com" ||
    host.endsWith(".example.com") ||
    host === "example.org" ||
    host.endsWith(".example.org") ||
    host === "example.net" ||
    host.endsWith(".example.net")
  ) {
    return true;
  }
  if (host.includes("placeholder")) return true;
  return false;
}

export function parseHttpUrl(value, { required = false } = {}) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    if (required) {
      return {
        ok: false,
        error: "Enter a link that starts with http:// or https://.",
      };
    }
    return { ok: true, url: "" };
  }

  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: "Enter a valid link that starts with http:// or https://.",
    };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "Link must start with http:// or https://." };
  }

  if (
    isBlockedHost(url.hostname) ||
    trimmed.toLowerCase().includes("placeholder")
  ) {
    return {
      ok: false,
      error: "Use a real link. Placeholder addresses are not accepted.",
    };
  }

  return { ok: true, url: url.toString() };
}

export function isDisplayableUrl(value) {
  const result = parseHttpUrl(value, { required: false });
  return Boolean(result.ok && result.url);
}

export function validateResourceInput(input) {
  const title = String(input?.title || "").trim();
  const description = String(input?.description || "").trim();
  const type = input?.type;

  if (!title) return { ok: false, error: "Enter a resource title." };
  if (title.length > TITLE_MAX) {
    return { ok: false, error: "Title must be 140 characters or fewer." };
  }
  if (!description) return { ok: false, error: "Enter a short description." };
  if (description.length > DESCRIPTION_MAX) {
    return {
      ok: false,
      error: "Description must be 500 characters or fewer.",
    };
  }
  if (!RESOURCE_TYPES.includes(type)) {
    return { ok: false, error: "Choose a resource type." };
  }

  const urlResult = parseHttpUrl(input?.url, { required: false });
  if (!urlResult.ok) return urlResult;

  const minutes = Number(input?.estimatedMinutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
    return {
      ok: false,
      error: "Estimated time must be a whole number of minutes from 1 to 600.",
    };
  }

  const order = Number(input?.order);
  if (!Number.isInteger(order) || order < 1 || order > 999) {
    return {
      ok: false,
      error: "Display order must be a whole number from 1 to 999.",
    };
  }

  return {
    ok: true,
    value: {
      title,
      description,
      type,
      url: urlResult.url,
      estimatedMinutes: minutes,
      order,
    },
  };
}

export function validateSessionInput(input) {
  const title = String(input?.title || "").trim();
  const description = String(input?.description || "").trim();
  const hostName = String(input?.hostName || "").trim();
  const hostAffiliation = input?.hostAffiliation;
  const type = input?.type;

  if (!title) return { ok: false, error: "Enter a session title." };
  if (title.length > TITLE_MAX) {
    return { ok: false, error: "Title must be 140 characters or fewer." };
  }
  if (!description) return { ok: false, error: "Enter a session description." };
  if (description.length > DESCRIPTION_MAX) {
    return {
      ok: false,
      error: "Description must be 500 characters or fewer.",
    };
  }
  if (!hostName) return { ok: false, error: "Enter the host's name." };
  if (hostName.length > TITLE_MAX) {
    return { ok: false, error: "Host name must be 140 characters or fewer." };
  }
  if (!AFFILIATIONS.includes(hostAffiliation)) {
    return { ok: false, error: "Choose Honda or OSU as the host affiliation." };
  }
  if (!SESSION_TYPES.includes(type)) {
    return { ok: false, error: "Choose a session type." };
  }

  const start = new Date(input?.startsAt);
  if (!input?.startsAt || Number.isNaN(start.getTime())) {
    return { ok: false, error: "Choose a valid date and time." };
  }

  const meeting = parseHttpUrl(input?.meetingUrl, { required: true });
  if (!meeting.ok) return meeting;

  const capacity = Number(input?.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
    return {
      ok: false,
      error: "Capacity must be a whole number from 1 to 500.",
    };
  }

  return {
    ok: true,
    value: {
      title,
      description,
      hostName,
      hostAffiliation,
      startsAt: start.toISOString(),
      type,
      meetingUrl: meeting.url,
      capacity,
    },
  };
}

export function registrationBlockReason(
  session,
  registrations,
  participantId,
  now = Date.now()
) {
  if (!session) return "That session is no longer available.";
  if (!participantId) return "Choose who is registering.";

  const start = new Date(session.startsAt).getTime();
  if (Number.isNaN(start)) return "This session does not have a valid time.";
  if (start < now) return "This session has already started.";

  const taken = (registrations || []).filter(
    (item) => item && item.sessionId === session.id
  );
  if (taken.some((item) => item.participantId === participantId)) {
    return "You are already registered for this session.";
  }

  const capacity = Number(session.capacity);
  if (!Number.isInteger(capacity) || capacity < 1) {
    return "This session does not have a valid capacity.";
  }
  if (taken.length >= capacity) return "This session is full.";
  return null;
}

export function sortResources(resources) {
  return [...(resources || [])].sort((a, b) => {
    const orderDiff = (Number(a.order) || 0) - (Number(b.order) || 0);
    if (orderDiff !== 0) return orderDiff;
    return String(a.title || "").localeCompare(String(b.title || ""));
  });
}

export function splitSessions(sessions, now) {
  const upcoming = [];
  const past = [];
  (sessions || []).forEach((session) => {
    const time = new Date(session.startsAt).getTime();
    if (
      now !== null &&
      now !== undefined &&
      !Number.isNaN(time) &&
      time < now
    ) {
      past.push(session);
    } else {
      upcoming.push(session);
    }
  });
  upcoming.sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  past.sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt));
  return { upcoming, past };
}

export function formatMinutes(minutes) {
  const value = Number(minutes);
  if (!Number.isInteger(value) || value <= 0) return "Time not set";
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const mins = value % 60;
  if (mins === 0) return hours === 1 ? "1 hr" : `${hours} hr`;
  return `${hours} hr ${mins} min`;
}

export function isAcceptedMember(applications, projectId, studentId) {
  if (!projectId || !studentId) return false;
  return (applications || []).some(
    (app) =>
      app &&
      app.projectId === projectId &&
      app.studentId === studentId &&
      app.status === "Accepted"
  );
}

export function getAcceptedMembers(projectId, applications, students) {
  const seen = new Set();
  const members = [];
  (applications || []).forEach((app) => {
    if (!app || app.projectId !== projectId || app.status !== "Accepted") {
      return;
    }
    if (seen.has(app.studentId)) return;
    seen.add(app.studentId);
    const student = (students || []).find((item) => item.id === app.studentId);
    if (!student) return;
    members.push({
      ...student,
      applicationId: app.id,
      example: Boolean(app.example),
    });
  });
  return members;
}

export function progressSummary(
  resources,
  progressRecords,
  participantId,
  projectId
) {
  const list = sortResources(
    (resources || []).filter(
      (item) => item && item.projectId === projectId && item.id
    )
  );
  const completedIds = new Set();
  (progressRecords || []).forEach((record) => {
    if (
      record &&
      record.projectId === projectId &&
      record.participantId === participantId &&
      record.completed &&
      list.some((item) => item.id === record.resourceId)
    ) {
      completedIds.add(record.resourceId);
    }
  });

  const done = list.filter((item) => completedIds.has(item.id));
  const remaining = list.filter((item) => !completedIds.has(item.id));
  const total = list.length;
  const completed = done.length;
  const percent = total === 0 ? null : Math.round((completed / total) * 100);
  return { total, completed, percent, done, remaining };
}

export function sessionsForParticipant(
  sessions,
  registrations,
  participantId,
  projectId
) {
  const ids = new Set(
    (registrations || [])
      .filter(
        (item) =>
          item &&
          item.participantId === participantId &&
          item.projectId === projectId
      )
      .map((item) => item.sessionId)
  );
  return (sessions || []).filter(
    (session) => session && session.projectId === projectId && ids.has(session.id)
  );
}

export function teamProgress(resources, progressRecords, projectId, members) {
  const rows = (members || []).map((member) => ({
    member,
    ...progressSummary(resources, progressRecords, member.id, projectId),
  }));
  const totalResources = rows[0]?.total || progressSummary(resources, [], "", projectId).total;
  const possible = totalResources * rows.length;
  const completed = rows.reduce((sum, row) => sum + row.completed, 0);
  const percent = possible === 0 ? null : Math.round((completed / possible) * 100);
  return { totalResources, possible, completed, percent, rows };
}

export function toDatetimeLocalValue(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function seatsTaken(sessionId, registrations) {
  return (registrations || []).filter((item) => item && item.sessionId === sessionId)
    .length;
}
