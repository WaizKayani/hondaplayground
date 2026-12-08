import {
  DEFAULT_PROGRESS,
  DEFAULT_REGISTRATIONS,
  DEFAULT_RESOURCES,
  DEFAULT_SESSIONS,
  EXAMPLE_APPLICATIONS,
} from "../../data/learning.js";
import { DEFAULT_PROJECTS } from "../../data/projects.js";
import { DEFAULT_STUDENTS } from "../../data/students.js";
import { getPool, withTransaction } from "./db.js";

const SEED_START = Date.parse("2026-10-01T15:00:00.000Z");

function stamp(index) {
  return new Date(SEED_START + index * 1000).toISOString();
}

export async function seedDemoData() {
  await withTransaction(async (client) => {
    await client.query(`
      TRUNCATE TABLE
        registrations,
        progress,
        resources,
        sessions,
        applications,
        projects,
        students
      RESTART IDENTITY CASCADE
    `);

    for (let index = 0; index < DEFAULT_STUDENTS.length; index += 1) {
      const student = DEFAULT_STUDENTS[index];
      await client.query(
        `INSERT INTO students (
          id, name, major, year, skills, interests, availability, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          student.id,
          student.name,
          student.major,
          student.year,
          student.skills,
          student.interests,
          student.availability,
          stamp(index),
        ]
      );
    }

    for (let index = 0; index < DEFAULT_PROJECTS.length; index += 1) {
      const project = DEFAULT_PROJECTS[index];
      await client.query(
        `INSERT INTO projects (
          id, title, description, categories, skills, weekly_hours, duration,
          positions, expected_outcome, status, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          project.id,
          project.title,
          project.description,
          project.categories,
          project.skills,
          project.weeklyHours,
          project.duration,
          project.positions,
          project.expectedOutcome,
          project.status,
          stamp(index + 10),
        ]
      );
    }

    for (const application of EXAMPLE_APPLICATIONS) {
      await client.query(
        `INSERT INTO applications (
          id, project_id, student_id, message, status, submitted_at, example
        ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          application.id,
          application.projectId,
          application.studentId,
          application.message,
          application.status,
          application.date,
          Boolean(application.example),
        ]
      );
    }

    for (const resource of DEFAULT_RESOURCES) {
      await client.query(
        `INSERT INTO resources (
          id, project_id, title, description, type, url, estimated_minutes,
          display_order, added_by_id, added_by_name, added_by_affiliation,
          added_by_role, created_at, example
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          resource.id,
          resource.projectId,
          resource.title,
          resource.description,
          resource.type,
          resource.url || "",
          resource.estimatedMinutes,
          resource.order,
          resource.addedById || "",
          resource.addedByName,
          resource.addedByAffiliation,
          resource.addedByRole || "",
          resource.createdAt,
          Boolean(resource.example),
        ]
      );
    }

    for (const session of DEFAULT_SESSIONS) {
      await client.query(
        `INSERT INTO sessions (
          id, project_id, title, description, host_name, host_affiliation,
          starts_at, type, meeting_url, capacity, created_at, example
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          session.id,
          session.projectId,
          session.title,
          session.description,
          session.hostName,
          session.hostAffiliation,
          session.startsAt,
          session.type,
          session.meetingUrl,
          session.capacity,
          session.createdAt,
          Boolean(session.example),
        ]
      );
    }

    for (const record of DEFAULT_PROGRESS) {
      await client.query(
        `INSERT INTO progress (
          id, project_id, resource_id, participant_id, completed, updated_at, example
        ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          record.id,
          record.projectId,
          record.resourceId,
          record.participantId,
          Boolean(record.completed),
          record.updatedAt,
          Boolean(record.example),
        ]
      );
    }

    for (const registration of DEFAULT_REGISTRATIONS) {
      await client.query(
        `INSERT INTO registrations (
          id, session_id, project_id, participant_id, participant_name,
          participant_affiliation, participant_kind, registered_at, example
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          registration.id,
          registration.sessionId,
          registration.projectId,
          registration.participantId,
          registration.participantName,
          registration.participantAffiliation,
          registration.participantKind,
          registration.registeredAt,
          Boolean(registration.example),
        ]
      );
    }
  });
}

export async function seedIfEmpty() {
  const existing = await getPool().query("SELECT count(*)::int AS count FROM students");
  if (existing.rows[0].count > 0) return false;
  await seedDemoData();
  return true;
}
