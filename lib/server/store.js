import { randomBytes } from "crypto";
import {
  isAcceptedMember,
  registrationBlockReason,
  validateResourceInput,
  validateSessionInput,
} from "../learning-rules.js";
import { withTransaction } from "./db.js";
import { StoreError } from "./errors.js";
import { seedDemoData } from "./seed.js";
import {
  validateApplicationMessage,
  validateProjectInput,
  validateStudentInput,
} from "./validate.js";

function createId(prefix) {
  return `${prefix}-${Date.now()}-${randomBytes(3).toString("hex")}`;
}

function iso(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString();
}

function mapStudent(row) {
  return {
    id: row.id,
    name: row.name,
    major: row.major,
    year: row.year,
    skills: row.skills || [],
    interests: row.interests || [],
    availability: row.availability,
  };
}

function mapProject(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    categories: row.categories || [],
    skills: row.skills || [],
    weeklyHours: row.weekly_hours,
    duration: row.duration,
    positions: row.positions,
    expectedOutcome: row.expected_outcome,
    status: row.status,
  };
}

function mapApplication(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    studentId: row.student_id,
    message: row.message,
    status: row.status,
    date: iso(row.submitted_at),
    example: Boolean(row.example),
  };
}

function mapResource(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    type: row.type,
    url: row.url || "",
    estimatedMinutes: row.estimated_minutes,
    order: row.display_order,
    addedById: row.added_by_id || "",
    addedByName: row.added_by_name,
    addedByAffiliation: row.added_by_affiliation,
    addedByRole: row.added_by_role || "",
    createdAt: iso(row.created_at),
    example: Boolean(row.example),
  };
}

function mapSession(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    hostName: row.host_name,
    hostAffiliation: row.host_affiliation,
    startsAt: iso(row.starts_at),
    type: row.type,
    meetingUrl: row.meeting_url,
    capacity: row.capacity,
    createdAt: iso(row.created_at),
    example: Boolean(row.example),
  };
}

function mapProgress(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    resourceId: row.resource_id,
    participantId: row.participant_id,
    completed: Boolean(row.completed),
    updatedAt: iso(row.updated_at),
    example: Boolean(row.example),
  };
}

function mapRegistration(row) {
  return {
    id: row.id,
    sessionId: row.session_id,
    projectId: row.project_id,
    participantId: row.participant_id,
    participantName: row.participant_name,
    participantAffiliation: row.participant_affiliation,
    participantKind: row.participant_kind,
    registeredAt: iso(row.registered_at),
    example: Boolean(row.example),
  };
}

function checked(result, error) {
  if (!result.ok) throw new StoreError(result.error);
  return result;
}

async function acceptedCount(client, projectId) {
  const result = await client.query(
    `SELECT count(*)::int AS count
     FROM applications
     WHERE project_id = $1 AND status = 'Accepted'`,
    [projectId]
  );
  return result.rows[0].count;
}

export async function getState(client) {
  const db = client;
  if (!db) {
    return withTransaction((tx) => getState(tx));
  }

  const projects = await db.query(
    "SELECT * FROM projects ORDER BY created_at ASC, id ASC"
  );
  const students = await db.query(
    "SELECT * FROM students ORDER BY created_at ASC, id ASC"
  );
  const applications = await db.query(
    "SELECT * FROM applications ORDER BY submitted_at DESC, id ASC"
  );
  const resources = await db.query(
    "SELECT * FROM resources ORDER BY display_order ASC, title ASC, id ASC"
  );
  const sessions = await db.query(
    "SELECT * FROM sessions ORDER BY starts_at ASC, id ASC"
  );
  const progress = await db.query(
    "SELECT * FROM progress ORDER BY updated_at ASC, id ASC"
  );
  const registrations = await db.query(
    "SELECT * FROM registrations ORDER BY registered_at ASC, id ASC"
  );

  return {
    projects: projects.rows.map(mapProject),
    students: students.rows.map(mapStudent),
    applications: applications.rows.map(mapApplication),
    resources: resources.rows.map(mapResource),
    sessions: sessions.rows.map(mapSession),
    progress: progress.rows.map(mapProgress),
    registrations: registrations.rows.map(mapRegistration),
  };
}

export async function resetDemo() {
  await seedDemoData();
  return { state: await getState() };
}

export async function createStudent(input) {
  const value = checked(validateStudentInput(input)).value;
  return withTransaction(async (client) => {
    const id = createId("stu");
    await client.query(
      `INSERT INTO students (
        id, name, major, year, skills, interests, availability
      ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        id,
        value.name,
        value.major,
        value.year,
        value.skills,
        value.interests,
        value.availability,
      ]
    );
    const row = await client.query("SELECT * FROM students WHERE id = $1", [id]);
    return { student: mapStudent(row.rows[0]), state: await getState(client) };
  });
}

export async function createProject(input) {
  const value = checked(validateProjectInput(input)).value;
  return withTransaction(async (client) => {
    const id = createId("proj");
    await client.query(
      `INSERT INTO projects (
        id, title, description, categories, skills, weekly_hours, duration,
        positions, expected_outcome, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        id,
        value.title,
        value.description,
        value.categories,
        value.skills,
        value.weeklyHours,
        value.duration,
        value.positions,
        value.expectedOutcome,
        value.status,
      ]
    );
    const row = await client.query("SELECT * FROM projects WHERE id = $1", [id]);
    return { project: mapProject(row.rows[0]), state: await getState(client) };
  });
}

export async function updateProject(id, input) {
  const value = checked(validateProjectInput(input)).value;
  return withTransaction(async (client) => {
    const existing = await client.query(
      "SELECT * FROM projects WHERE id = $1 FOR UPDATE",
      [id]
    );
    if (!existing.rows[0]) throw new StoreError("Project not found.", 404);
    const taken = await acceptedCount(client, id);
    if (value.positions < taken) {
      throw new StoreError(
        `Cannot set positions below the ${taken} already accepted student(s).`
      );
    }
    await client.query(
      `UPDATE projects SET
        title = $2,
        description = $3,
        categories = $4,
        skills = $5,
        weekly_hours = $6,
        duration = $7,
        positions = $8,
        expected_outcome = $9,
        status = $10
      WHERE id = $1`,
      [
        id,
        value.title,
        value.description,
        value.categories,
        value.skills,
        value.weeklyHours,
        value.duration,
        value.positions,
        value.expectedOutcome,
        value.status,
      ]
    );
    return { state: await getState(client) };
  });
}

export async function setProjectStatus(id, status) {
  if (status !== "open" && status !== "closed") {
    throw new StoreError("Choose open or closed.");
  }
  return withTransaction(async (client) => {
    const existing = await client.query(
      "SELECT * FROM projects WHERE id = $1 FOR UPDATE",
      [id]
    );
    if (!existing.rows[0]) throw new StoreError("Project not found.", 404);
    const project = mapProject(existing.rows[0]);
    const taken = await acceptedCount(client, id);
    if (status === "open" && taken >= project.positions) {
      throw new StoreError(
        "Cannot reopen a project with no remaining positions. Increase positions first."
      );
    }
    await client.query("UPDATE projects SET status = $2 WHERE id = $1", [id, status]);
    return { state: await getState(client) };
  });
}

export async function createApplication(input) {
  const message = checked(validateApplicationMessage(input?.message)).message;
  const projectId = String(input?.projectId || "");
  const studentId = String(input?.studentId || "");
  if (!projectId || !studentId) {
    throw new StoreError("Choose a project and student profile.");
  }

  return withTransaction(async (client) => {
    const student = await client.query("SELECT id FROM students WHERE id = $1", [
      studentId,
    ]);
    if (!student.rows[0]) {
      throw new StoreError("Select a student profile before applying.");
    }
    const projectResult = await client.query(
      "SELECT * FROM projects WHERE id = $1 FOR UPDATE",
      [projectId]
    );
    if (!projectResult.rows[0]) throw new StoreError("Project not found.", 404);
    const project = mapProject(projectResult.rows[0]);
    const existing = await client.query(
      "SELECT id FROM applications WHERE project_id = $1 AND student_id = $2",
      [projectId, studentId]
    );
    if (existing.rows[0]) {
      throw new StoreError("You already applied to this project.");
    }
    const taken = await acceptedCount(client, projectId);
    if (project.status !== "open" || project.positions - taken <= 0) {
      throw new StoreError("This project is full or closed.");
    }
    const id = createId("app");
    try {
      await client.query(
        `INSERT INTO applications (
          id, project_id, student_id, message, status, submitted_at, example
        ) VALUES ($1,$2,$3,$4,'Pending',$5,false)`,
        [id, projectId, studentId, message, new Date().toISOString()]
      );
    } catch (error) {
      if (error.code === "23505") {
        throw new StoreError("You already applied to this project.");
      }
      throw error;
    }
    return { state: await getState(client) };
  });
}

export async function setApplicationStatus(id, status) {
  if (status !== "Accepted" && status !== "Rejected") {
    throw new StoreError("Choose accepted or rejected.");
  }
  return withTransaction(async (client) => {
    const appResult = await client.query(
      "SELECT * FROM applications WHERE id = $1 FOR UPDATE",
      [id]
    );
    if (!appResult.rows[0]) throw new StoreError("Application not found.", 404);
    const application = mapApplication(appResult.rows[0]);

    if (status === "Rejected") {
      if (application.status === "Rejected") {
        throw new StoreError("This application is already rejected.");
      }
      await client.query("UPDATE applications SET status = 'Rejected' WHERE id = $1", [
        id,
      ]);
      return { state: await getState(client) };
    }

    if (application.status === "Accepted") {
      throw new StoreError("This application is already accepted.");
    }
    const projectResult = await client.query(
      "SELECT * FROM projects WHERE id = $1 FOR UPDATE",
      [application.projectId]
    );
    if (!projectResult.rows[0]) throw new StoreError("Project not found.", 404);
    const project = mapProject(projectResult.rows[0]);
    const duplicate = await client.query(
      `SELECT id FROM applications
       WHERE project_id = $1 AND student_id = $2 AND status = 'Accepted' AND id <> $3`,
      [application.projectId, application.studentId, application.id]
    );
    if (duplicate.rows[0]) {
      throw new StoreError("This student is already accepted for this project.");
    }
    const taken = await acceptedCount(client, application.projectId);
    if (project.status !== "open" || taken >= project.positions) {
      throw new StoreError("Cannot accept more students. Project is full or closed.");
    }
    await client.query("UPDATE applications SET status = 'Accepted' WHERE id = $1", [id]);
    if (taken + 1 >= project.positions) {
      await client.query("UPDATE projects SET status = 'closed' WHERE id = $1", [
        project.id,
      ]);
    }
    return { state: await getState(client) };
  });
}

function contributor(actor) {
  const name = String(actor?.name || "Contributor").trim() || "Contributor";
  return {
    id: String(actor?.id || "").slice(0, 80),
    name: name.slice(0, 140),
    affiliation: actor?.affiliation === "Honda" ? "Honda" : "OSU",
    role: String(actor?.role || "").slice(0, 160),
  };
}

export async function createResource(projectId, input, actor) {
  if (!projectId) throw new StoreError("Project not found.", 404);
  const value = checked(validateResourceInput(input)).value;
  const person = contributor(actor);
  return withTransaction(async (client) => {
    const project = await client.query("SELECT id FROM projects WHERE id = $1", [
      projectId,
    ]);
    if (!project.rows[0]) throw new StoreError("Project not found.", 404);
    const id = createId("res");
    await client.query(
      `INSERT INTO resources (
        id, project_id, title, description, type, url, estimated_minutes,
        display_order, added_by_id, added_by_name, added_by_affiliation,
        added_by_role, created_at, example
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,false)`,
      [
        id,
        projectId,
        value.title,
        value.description,
        value.type,
        value.url,
        value.estimatedMinutes,
        value.order,
        person.id,
        person.name,
        person.affiliation,
        person.role,
        new Date().toISOString(),
      ]
    );
    return { state: await getState(client) };
  });
}

export async function updateResource(id, input) {
  const value = checked(validateResourceInput(input)).value;
  return withTransaction(async (client) => {
    const existing = await client.query("SELECT id FROM resources WHERE id = $1", [id]);
    if (!existing.rows[0]) {
      throw new StoreError("That resource is no longer available.", 404);
    }
    await client.query(
      `UPDATE resources SET
        title = $2,
        description = $3,
        type = $4,
        url = $5,
        estimated_minutes = $6,
        display_order = $7
      WHERE id = $1`,
      [
        id,
        value.title,
        value.description,
        value.type,
        value.url,
        value.estimatedMinutes,
        value.order,
      ]
    );
    return { state: await getState(client) };
  });
}

export async function deleteResource(id) {
  return withTransaction(async (client) => {
    const deleted = await client.query("DELETE FROM resources WHERE id = $1", [id]);
    if (deleted.rowCount === 0) {
      throw new StoreError("That resource is no longer available.", 404);
    }
    return { state: await getState(client) };
  });
}

export async function createSession(projectId, input) {
  if (!projectId) throw new StoreError("Project not found.", 404);
  const value = checked(validateSessionInput(input)).value;
  return withTransaction(async (client) => {
    const project = await client.query("SELECT id FROM projects WHERE id = $1", [
      projectId,
    ]);
    if (!project.rows[0]) throw new StoreError("Project not found.", 404);
    const id = createId("ses");
    await client.query(
      `INSERT INTO sessions (
        id, project_id, title, description, host_name, host_affiliation,
        starts_at, type, meeting_url, capacity, created_at, example
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,false)`,
      [
        id,
        projectId,
        value.title,
        value.description,
        value.hostName,
        value.hostAffiliation,
        value.startsAt,
        value.type,
        value.meetingUrl,
        value.capacity,
        new Date().toISOString(),
      ]
    );
    return { state: await getState(client) };
  });
}

export async function updateSession(id, input) {
  const value = checked(validateSessionInput(input)).value;
  return withTransaction(async (client) => {
    const existing = await client.query("SELECT id FROM sessions WHERE id = $1", [id]);
    if (!existing.rows[0]) {
      throw new StoreError("That session is no longer available.", 404);
    }
    await client.query(
      `UPDATE sessions SET
        title = $2,
        description = $3,
        host_name = $4,
        host_affiliation = $5,
        starts_at = $6,
        type = $7,
        meeting_url = $8,
        capacity = $9
      WHERE id = $1`,
      [
        id,
        value.title,
        value.description,
        value.hostName,
        value.hostAffiliation,
        value.startsAt,
        value.type,
        value.meetingUrl,
        value.capacity,
      ]
    );
    return { state: await getState(client) };
  });
}

export async function deleteSession(id) {
  return withTransaction(async (client) => {
    const deleted = await client.query("DELETE FROM sessions WHERE id = $1", [id]);
    if (deleted.rowCount === 0) {
      throw new StoreError("That session is no longer available.", 404);
    }
    return { state: await getState(client) };
  });
}

async function membershipApplications(client, projectId) {
  const result = await client.query(
    "SELECT * FROM applications WHERE project_id = $1",
    [projectId]
  );
  return result.rows.map(mapApplication);
}

export async function setResourceCompletion(input) {
  const projectId = String(input?.projectId || "");
  const resourceId = String(input?.resourceId || "");
  const participantId = String(input?.participantId || "");
  const completed = Boolean(input?.completed);
  if (!participantId) {
    throw new StoreError("Select a student profile before tracking progress.");
  }

  return withTransaction(async (client) => {
    const applications = await membershipApplications(client, projectId);
    if (!isAcceptedMember(applications, projectId, participantId)) {
      throw new StoreError(
        "Progress tracking opens after Honda accepts you onto this project."
      );
    }
    const resource = await client.query(
      "SELECT id FROM resources WHERE id = $1 AND project_id = $2",
      [resourceId, projectId]
    );
    if (!resource.rows[0]) {
      throw new StoreError("That resource is no longer available.", 404);
    }
    const existing = await client.query(
      `SELECT id FROM progress
       WHERE project_id = $1 AND resource_id = $2 AND participant_id = $3
       FOR UPDATE`,
      [projectId, resourceId, participantId]
    );
    const id = existing.rows[0]?.id || createId("prog");
    if (existing.rows[0]) {
      await client.query(
        "UPDATE progress SET completed = $2, updated_at = $3 WHERE id = $1",
        [id, completed, new Date().toISOString()]
      );
    } else {
      await client.query(
        `INSERT INTO progress (
          id, project_id, resource_id, participant_id, completed, updated_at, example
        ) VALUES ($1,$2,$3,$4,$5,$6,false)`,
        [id, projectId, resourceId, participantId, completed, new Date().toISOString()]
      );
    }
    return { state: await getState(client) };
  });
}

function participantFrom(input) {
  const id = String(input?.id || "").trim();
  const name = String(input?.name || "").trim();
  if (!id || !name) throw new StoreError("Choose who is registering.");
  if (name.length > 140 || id.length > 80) {
    throw new StoreError("Choose who is registering.");
  }
  return {
    id,
    name,
    affiliation: input?.affiliation === "Honda" ? "Honda" : "OSU",
    kind: input?.kind === "student" ? "student" : "contributor",
  };
}

export async function registerForSession(input) {
  const sessionId = String(input?.sessionId || "");
  const participant = participantFrom(input?.participant);
  return withTransaction(async (client) => {
    const sessionResult = await client.query(
      "SELECT * FROM sessions WHERE id = $1 FOR UPDATE",
      [sessionId]
    );
    if (!sessionResult.rows[0]) {
      throw new StoreError("That session is no longer available.", 404);
    }
    const session = mapSession(sessionResult.rows[0]);
    if (participant.kind === "student") {
      const applications = await membershipApplications(client, session.projectId);
      if (!isAcceptedMember(applications, session.projectId, participant.id)) {
        throw new StoreError(
          "Session registration opens after Honda accepts you onto this project."
        );
      }
      const student = await client.query("SELECT id FROM students WHERE id = $1", [
        participant.id,
      ]);
      if (!student.rows[0]) {
        throw new StoreError("Select a student profile before registering.");
      }
    }
    const registrationRows = await client.query(
      "SELECT * FROM registrations WHERE session_id = $1",
      [session.id]
    );
    const registrations = registrationRows.rows.map(mapRegistration);
    const reason = registrationBlockReason(
      session,
      registrations,
      participant.id,
      Date.now()
    );
    if (reason) throw new StoreError(reason);
    try {
      await client.query(
        `INSERT INTO registrations (
          id, session_id, project_id, participant_id, participant_name,
          participant_affiliation, participant_kind, registered_at, example
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,false)`,
        [
          createId("reg"),
          session.id,
          session.projectId,
          participant.id,
          participant.name,
          participant.affiliation,
          participant.kind,
          new Date().toISOString(),
        ]
      );
    } catch (error) {
      if (error.code === "23505") {
        throw new StoreError("You are already registered for this session.");
      }
      throw error;
    }
    return { state: await getState(client) };
  });
}

export async function cancelRegistration(input) {
  const sessionId = String(input?.sessionId || "");
  const participantId = String(input?.participantId || "");
  return withTransaction(async (client) => {
    const deleted = await client.query(
      "DELETE FROM registrations WHERE session_id = $1 AND participant_id = $2",
      [sessionId, participantId]
    );
    if (deleted.rowCount === 0) {
      throw new StoreError("You are not registered for this session.");
    }
    return { state: await getState(client) };
  });
}
