const base = process.env.TEST_BASE_URL || "http://127.0.0.1:43125";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function api(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await response.json();
  return { status: response.status, data };
}

function futureIso(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function sessionInput(overrides = {}) {
  return {
    title: "Capacity check",
    description: "A session used to verify registration rules.",
    hostName: "Jordan Hale",
    hostAffiliation: "Honda",
    startsAt: futureIso(10),
    type: "Workshop",
    meetingUrl: "https://www.tensorflow.org/tutorials/images/classification",
    capacity: 1,
    ...overrides,
  };
}

async function main() {
  let result = await api("/api/reset", { method: "POST" });
  assert(result.status === 200, `reset failed: ${result.data.error || result.status}`);
  let state = result.data.state;
  assert(state.projects.length === 5, "expected 5 projects");
  assert(state.students.length === 3, "expected 3 students");
  assert(state.applications.length === 1, "expected the example application");
  assert(state.applications[0].status === "Accepted", "Sarah should be accepted");
  assert(state.applications[0].example === true, "example application flag");
  const proj1Resources = state.resources.filter((item) => item.projectId === "proj-1");
  const sarahDone = state.progress.filter(
    (item) => item.participantId === "stu-2" && item.completed && item.projectId === "proj-1"
  );
  assert(proj1Resources.length === 4, "proj-1 should have 4 resources");
  assert(sarahDone.length === 2, "Sarah should have 2 completed resources");
  assert(
    state.registrations.some((item) => item.participantId === "stu-2"),
    "Sarah should be registered"
  );

  result = await api("/api/students", {
    method: "POST",
    body: JSON.stringify({
      name: "",
      major: "Computer Science",
      year: "Junior",
    }),
  });
  assert(result.status === 400, "blank student name should fail");

  result = await api("/api/students", {
    method: "POST",
    body: JSON.stringify({
      name: "Riley Kim",
      major: "Data Analytics",
      year: "Sophomore",
      skills: ["SQL", "Python"],
      interests: ["Data Science"],
      availability: "7 hours/week",
    }),
  });
  assert(result.status === 200, result.data.error || "create student");
  const riley = result.data.student;
  assert(riley.id && riley.name === "Riley Kim", "created student returned");
  assert(result.data.state.students.some((item) => item.id === riley.id), "student saved");

  result = await api("/api/projects", {
    method: "POST",
    body: JSON.stringify({
      title: "Shared inventory review",
      description: "A one-seat project for testing acceptance.",
      categories: ["Data Science"],
      skills: ["SQL"],
      weeklyHours: 4,
      duration: "4 weeks",
      positions: 1,
      expectedOutcome: "A short review.",
      status: "open",
    }),
  });
  assert(result.status === 200, result.data.error || "create project");
  const project = result.data.project;
  assert(project.positions === 1 && project.status === "open", "project fields");

  result = await api("/api/projects", {
    method: "POST",
    body: JSON.stringify({
      title: "Missing category",
      description: "Should fail.",
      categories: [],
      skills: [],
      weeklyHours: 4,
      duration: "1 week",
      positions: 1,
      expectedOutcome: "None",
      status: "open",
    }),
  });
  assert(result.status === 400, "project without a category should fail");

  result = await api("/api/applications", {
    method: "POST",
    body: JSON.stringify({
      projectId: project.id,
      studentId: riley.id,
      message: "I want to practice SQL on a shared project.",
    }),
  });
  assert(result.status === 200, result.data.error || "apply");
  const application = result.data.state.applications.find(
    (item) => item.projectId === project.id && item.studentId === riley.id
  );
  assert(application && application.status === "Pending", "pending application");

  result = await api("/api/applications", {
    method: "POST",
    body: JSON.stringify({
      projectId: project.id,
      studentId: riley.id,
      message: "Applying again.",
    }),
  });
  assert(result.status === 400, "duplicate application should fail");
  assert(
    result.data.error === "You already applied to this project.",
    result.data.error
  );

  result = await api(`/api/applications/${application.id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "Accepted" }),
  });
  assert(result.status === 200, result.data.error || "accept");
  state = result.data.state;
  const accepted = state.applications.find((item) => item.id === application.id);
  const closed = state.projects.find((item) => item.id === project.id);
  assert(accepted.status === "Accepted", "application accepted");
  assert(closed.status === "closed", "full project should close");

  result = await api(`/api/projects/${project.id}`, {
    method: "PATCH",
    body: JSON.stringify({ statusOnly: true, status: "open" }),
  });
  assert(result.status === 400, "reopening a full project should fail");

  result = await api("/api/projects", {
    method: "POST",
    body: JSON.stringify({
      title: "Two seat review",
      description: "A project used to check the position limit.",
      categories: ["Data Science"],
      skills: ["SQL"],
      weeklyHours: 4,
      duration: "4 weeks",
      positions: 2,
      expectedOutcome: "A short review.",
      status: "open",
    }),
  });
  assert(result.status === 200, result.data.error || "create two-seat project");
  const twoSeat = result.data.project;
  for (const studentId of [riley.id, "stu-2"]) {
    result = await api("/api/applications", {
      method: "POST",
      body: JSON.stringify({
        projectId: twoSeat.id,
        studentId,
        message: "I can help with this review.",
      }),
    });
    assert(result.status === 200, result.data.error || "apply to two-seat project");
    const pending = result.data.state.applications.find(
      (item) => item.projectId === twoSeat.id && item.studentId === studentId
    );
    result = await api(`/api/applications/${pending.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "Accepted" }),
    });
    assert(result.status === 200, result.data.error || "accept two-seat application");
  }
  result = await api(`/api/projects/${twoSeat.id}`, {
    method: "PATCH",
    body: JSON.stringify({
      title: twoSeat.title,
      description: twoSeat.description,
      categories: twoSeat.categories,
      skills: twoSeat.skills,
      weeklyHours: twoSeat.weeklyHours,
      duration: twoSeat.duration,
      positions: 1,
      expectedOutcome: twoSeat.expectedOutcome,
      status: "closed",
    }),
  });
  assert(result.status === 400, "positions below accepted students should fail");
  assert(
    result.data.error.includes("Cannot set positions below"),
    result.data.error
  );

  result = await api("/api/applications", {
    method: "POST",
    body: JSON.stringify({
      projectId: "proj-2",
      studentId: "stu-1",
      message: "I want to work on the diagnostics dashboard.",
    }),
  });
  assert(result.status === 200, result.data.error || "alex apply");
  const alexApp = result.data.state.applications.find(
    (item) => item.projectId === "proj-2" && item.studentId === "stu-1"
  );
  result = await api(`/api/applications/${alexApp.id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "Rejected" }),
  });
  assert(result.status === 200, result.data.error || "reject");
  assert(
    result.data.state.applications.find((item) => item.id === alexApp.id).status ===
      "Rejected",
    "application rejected"
  );
  result = await api(`/api/applications/${alexApp.id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "Rejected" }),
  });
  assert(result.status === 400, "rejecting twice should fail");

  result = await api("/api/progress", {
    method: "PUT",
    body: JSON.stringify({
      projectId: "proj-1",
      resourceId: "res-proj-1-intro",
      participantId: "stu-1",
      completed: true,
    }),
  });
  assert(result.status === 400, "non-member progress should fail");

  result = await api("/api/resources", {
    method: "POST",
    body: JSON.stringify({
      projectId: "proj-1",
      resource: {
        title: "Bad link",
        description: "This should be rejected.",
        type: "Article",
        url: "https://example.com/not-real",
        estimatedMinutes: 10,
        order: 9,
      },
      actor: { id: "demo-honda-jordan", name: "Jordan Hale", affiliation: "Honda" },
    }),
  });
  assert(result.status === 400, "placeholder resource link should fail");

  result = await api("/api/resources", {
    method: "POST",
    body: JSON.stringify({
      projectId: "proj-1",
      resource: {
        title: "Extra inspection note",
        description: "A short note added through the API.",
        type: "Article",
        url: "https://en.wikipedia.org/wiki/Computer_vision",
        estimatedMinutes: 15,
        order: 9,
      },
      actor: {
        id: "demo-honda-jordan",
        name: "Jordan Hale",
        affiliation: "Honda",
        role: "Manufacturing Quality Engineer",
      },
    }),
  });
  assert(result.status === 200, result.data.error || "create resource");
  const resource = result.data.state.resources.find(
    (item) => item.title === "Extra inspection note"
  );
  assert(resource && resource.addedByName === "Jordan Hale", "resource author");

  result = await api("/api/progress", {
    method: "PUT",
    body: JSON.stringify({
      projectId: "proj-1",
      resourceId: resource.id,
      participantId: "stu-2",
      completed: true,
    }),
  });
  assert(result.status === 200, result.data.error || "mark complete");
  assert(
    result.data.state.progress.some(
      (item) => item.resourceId === resource.id && item.participantId === "stu-2" && item.completed
    ),
    "progress saved"
  );

  result = await api(`/api/resources/${resource.id}`, { method: "DELETE" });
  assert(result.status === 200, result.data.error || "delete resource");
  assert(
    !result.data.state.progress.some((item) => item.resourceId === resource.id),
    "deleting a resource removes its progress"
  );

  result = await api("/api/sessions", {
    method: "POST",
    body: JSON.stringify({
      projectId: "proj-1",
      session: sessionInput(),
    }),
  });
  assert(result.status === 200, result.data.error || "create session");
  const session = result.data.state.sessions.find((item) => item.title === "Capacity check");
  assert(session.capacity === 1, "session capacity");

  const jordan = {
    id: "demo-honda-jordan",
    name: "Jordan Hale",
    affiliation: "Honda",
    kind: "contributor",
  };
  const priya = {
    id: "demo-honda-priya",
    name: "Priya Nair",
    affiliation: "Honda",
    kind: "contributor",
  };

  const [first, second] = await Promise.all([
    api("/api/registrations", {
      method: "POST",
      body: JSON.stringify({ sessionId: session.id, participant: jordan }),
    }),
    api("/api/registrations", {
      method: "POST",
      body: JSON.stringify({ sessionId: session.id, participant: priya }),
    }),
  ]);
  const outcomes = [first, second];
  assert(outcomes.filter((item) => item.status === 200).length === 1, "one seat is filled");
  const loser = outcomes.find((item) => item.status !== 200);
  assert(loser.status === 400, "the other registration is rejected");
  assert(/full|already/i.test(loser.data.error), loser.data.error);

  result = await api("/api/registrations", {
    method: "POST",
    body: JSON.stringify({ sessionId: session.id, participant: jordan }),
  });
  assert(result.status === 400, "duplicate registration should fail");

  result = await api("/api/registrations", {
    method: "POST",
    body: JSON.stringify({
      sessionId: "ses-proj-1-workshop",
      participant: {
        id: "stu-1",
        name: "Alex Johnson",
        affiliation: "OSU",
        kind: "student",
      },
    }),
  });
  assert(result.status === 400, "a student who is not accepted cannot register");

  result = await api("/api/sessions", {
    method: "POST",
    body: JSON.stringify({
      projectId: "proj-1",
      session: sessionInput({
        title: "Already started",
        startsAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        capacity: 4,
      }),
    }),
  });
  assert(result.status === 200, result.data.error || "past session create");
  const past = result.data.state.sessions.find((item) => item.title === "Already started");
  result = await api("/api/registrations", {
    method: "POST",
    body: JSON.stringify({ sessionId: past.id, participant: priya }),
  });
  assert(result.status === 400, "past session registration should fail");
  assert(result.data.error === "This session has already started.", result.data.error);

  const registered = outcomes.find((item) => item.status === 200);
  const winner = registered === first ? jordan : priya;
  result = await api(
    `/api/registrations?sessionId=${encodeURIComponent(session.id)}&participantId=${encodeURIComponent(winner.id)}`,
    { method: "DELETE" }
  );
  assert(result.status === 200, result.data.error || "cancel");
  assert(
    !result.data.state.registrations.some(
      (item) => item.sessionId === session.id && item.participantId === winner.id
    ),
    "registration removed"
  );

  result = await api(`/api/sessions/${past.id}`, { method: "DELETE" });
  assert(result.status === 200, result.data.error || "delete session");
  assert(!result.data.state.sessions.some((item) => item.id === past.id), "session removed");

  result = await api("/api/reset", { method: "POST" });
  assert(result.status === 200, "final reset");
  assert(result.data.state.students.length === 3, "reset restores students");
  assert(result.data.state.projects.length === 5, "reset restores projects");
  assert(
    result.data.state.applications.some(
      (item) => item.id === "app-example-sarah-proj-1" && item.status === "Accepted"
    ),
    "reset restores Sarah"
  );
  console.log("Workflow checks passed.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
