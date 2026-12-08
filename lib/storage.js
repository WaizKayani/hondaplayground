const SELECTED_STUDENT_KEY = "honda-osu-selected-student";

function isBrowser() {
  return typeof window !== "undefined";
}

export function getSelectedStudentId() {
  if (!isBrowser()) return null;
  return localStorage.getItem(SELECTED_STUDENT_KEY);
}

export function saveSelectedStudentId(studentId) {
  if (!isBrowser()) return;
  if (studentId === null || studentId === undefined || studentId === "") {
    localStorage.removeItem(SELECTED_STUDENT_KEY);
  } else {
    localStorage.setItem(SELECTED_STUDENT_KEY, studentId);
  }
}

export function getAvailablePositions(project, applications) {
  const acceptedCount = (applications || []).filter(
    (app) => app.projectId === project.id && app.status === "Accepted"
  ).length;
  return Math.max(0, project.positions - acceptedCount);
}
