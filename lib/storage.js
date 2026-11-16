import {
  DEFAULT_PROGRESS,
  DEFAULT_REGISTRATIONS,
  DEFAULT_RESOURCES,
  DEFAULT_SESSIONS,
  EXAMPLE_APPLICATIONS,
} from "../data/learning";
import { DEFAULT_PROJECTS } from "../data/projects";
import { DEFAULT_STUDENTS } from "../data/students";

const KEYS = {
  projects: "honda-osu-projects",
  students: "honda-osu-students",
  selectedStudentId: "honda-osu-selected-student",
  applications: "honda-osu-applications",
};

export const LEARNING_KEYS = {
  resources: "honda-osu-learning-resources",
  sessions: "honda-osu-learning-sessions",
  progress: "honda-osu-learning-progress",
  registrations: "honda-osu-learning-registrations",
};

function safeParse(value, fallback) {
  try {
    if (value === null || value === undefined) {
      return fallback;
    }
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function isBrowser() {
  return typeof window !== "undefined";
}

export function getProjects() {
  if (!isBrowser()) return [...DEFAULT_PROJECTS];
  const stored = localStorage.getItem(KEYS.projects);
  if (stored === null) {
    localStorage.setItem(KEYS.projects, JSON.stringify(DEFAULT_PROJECTS));
    return [...DEFAULT_PROJECTS];
  }
  return safeParse(stored, [...DEFAULT_PROJECTS]);
}

export function saveProjects(projects) {
  if (!isBrowser()) return;
  localStorage.setItem(KEYS.projects, JSON.stringify(projects));
}

export function getStudents() {
  if (!isBrowser()) return [...DEFAULT_STUDENTS];
  const stored = localStorage.getItem(KEYS.students);
  if (stored === null) {
    localStorage.setItem(KEYS.students, JSON.stringify(DEFAULT_STUDENTS));
    return [...DEFAULT_STUDENTS];
  }
  return safeParse(stored, [...DEFAULT_STUDENTS]);
}

export function saveStudents(students) {
  if (!isBrowser()) return;
  localStorage.setItem(KEYS.students, JSON.stringify(students));
}

export function getSelectedStudentId() {
  if (!isBrowser()) return null;
  return localStorage.getItem(KEYS.selectedStudentId);
}

export function saveSelectedStudentId(studentId) {
  if (!isBrowser()) return;
  if (studentId === null || studentId === undefined) {
    localStorage.removeItem(KEYS.selectedStudentId);
  } else {
    localStorage.setItem(KEYS.selectedStudentId, studentId);
  }
}

export function getApplications() {
  if (!isBrowser()) return EXAMPLE_APPLICATIONS.map((app) => ({ ...app }));
  const stored = localStorage.getItem(KEYS.applications);
  if (stored === null) {
    localStorage.setItem(KEYS.applications, JSON.stringify(EXAMPLE_APPLICATIONS));
    return EXAMPLE_APPLICATIONS.map((app) => ({ ...app }));
  }
  const parsed = safeParse(stored, []);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveApplications(applications) {
  if (!isBrowser()) return;
  localStorage.setItem(KEYS.applications, JSON.stringify(applications));
}

export function resetDemoData() {
  if (!isBrowser()) return;
  localStorage.setItem(KEYS.projects, JSON.stringify(DEFAULT_PROJECTS));
  localStorage.setItem(KEYS.students, JSON.stringify(DEFAULT_STUDENTS));
  localStorage.setItem(KEYS.applications, JSON.stringify(EXAMPLE_APPLICATIONS));
  localStorage.setItem(LEARNING_KEYS.resources, JSON.stringify(DEFAULT_RESOURCES));
  localStorage.setItem(LEARNING_KEYS.sessions, JSON.stringify(DEFAULT_SESSIONS));
  localStorage.setItem(LEARNING_KEYS.progress, JSON.stringify(DEFAULT_PROGRESS));
  localStorage.setItem(
    LEARNING_KEYS.registrations,
    JSON.stringify(DEFAULT_REGISTRATIONS)
  );
  localStorage.removeItem(KEYS.selectedStudentId);
}

export function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getAvailablePositions(project, applications) {
  const acceptedCount = applications.filter(
    (app) => app.projectId === project.id && app.status === "Accepted"
  ).length;
  return Math.max(0, project.positions - acceptedCount);
}
