import { CATEGORIES } from "../../data/projects.js";
import { ACADEMIC_YEARS } from "../../data/students.js";

function stringList(value) {
  const source = Array.isArray(value) ? value : String(value || "").split(",");
  const items = [];
  for (const item of source) {
    const text = String(item || "").trim();
    if (!text || items.includes(text)) continue;
    if (text.length > 80) {
      return { ok: false, error: "Each skill or interest must be 80 characters or fewer." };
    }
    items.push(text);
    if (items.length > 30) {
      return { ok: false, error: "Enter 30 skills or interests or fewer." };
    }
  }
  return { ok: true, items };
}

export function validateStudentInput(input) {
  const name = String(input?.name || "").trim();
  const major = String(input?.major || "").trim();
  const year = input?.year;
  const availability = String(input?.availability || "").trim() || "Not specified";

  if (!name || !major) {
    return { ok: false, error: "Name and major are required." };
  }
  if (name.length > 140 || major.length > 140) {
    return { ok: false, error: "Name and major must be 140 characters or fewer." };
  }
  if (!ACADEMIC_YEARS.includes(year)) {
    return { ok: false, error: "Choose an academic year." };
  }
  if (availability.length > 140) {
    return { ok: false, error: "Availability must be 140 characters or fewer." };
  }

  const skills = stringList(input?.skills);
  if (!skills.ok) return skills;
  const interests = stringList(input?.interests);
  if (!interests.ok) return interests;

  return {
    ok: true,
    value: {
      name,
      major,
      year,
      skills: skills.items,
      interests: interests.items,
      availability,
    },
  };
}

export function validateProjectInput(input) {
  const title = String(input?.title || "").trim();
  const description = String(input?.description || "").trim();
  const duration = String(input?.duration || "").trim() || "TBD";
  const expectedOutcome = String(input?.expectedOutcome || "").trim() || "TBD";
  const status = input?.status;

  if (!title || !description) {
    return { ok: false, error: "Title and description are required." };
  }
  if (title.length > 200) {
    return { ok: false, error: "Title must be 200 characters or fewer." };
  }
  if (description.length > 4000) {
    return { ok: false, error: "Description must be 4000 characters or fewer." };
  }
  if (duration.length > 80) {
    return { ok: false, error: "Duration must be 80 characters or fewer." };
  }
  if (expectedOutcome.length > 2000) {
    return { ok: false, error: "Expected outcome must be 2000 characters or fewer." };
  }
  if (status !== "open" && status !== "closed") {
    return { ok: false, error: "Choose open or closed." };
  }

  const categories = Array.isArray(input?.categories)
    ? [...new Set(input.categories.map((item) => String(item)))]
    : [];
  if (categories.length === 0) {
    return { ok: false, error: "Select at least one category." };
  }
  if (categories.some((category) => !CATEGORIES.includes(category))) {
    return { ok: false, error: "Choose a category from the project list." };
  }

  const skills = stringList(input?.skills);
  if (!skills.ok) return skills;

  const weeklyHours = Number(input?.weeklyHours);
  if (!Number.isInteger(weeklyHours) || weeklyHours < 1 || weeklyHours > 168) {
    return {
      ok: false,
      error: "Weekly hours must be a whole number from 1 to 168.",
    };
  }

  const positions = Number(input?.positions);
  if (!Number.isInteger(positions) || positions < 1 || positions > 500) {
    return {
      ok: false,
      error: "Positions must be a whole number from 1 to 500.",
    };
  }

  return {
    ok: true,
    value: {
      title,
      description,
      categories,
      skills: skills.items,
      weeklyHours,
      duration,
      positions,
      expectedOutcome,
      status,
    },
  };
}

export function validateApplicationMessage(message) {
  const text = String(message || "").trim();
  if (!text) {
    return { ok: false, error: "Please explain why you are interested." };
  }
  if (text.length > 4000) {
    return { ok: false, error: "Interest message must be 4000 characters or fewer." };
  }
  return { ok: true, message: text };
}
