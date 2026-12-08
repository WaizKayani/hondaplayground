CREATE TABLE IF NOT EXISTS students (
  id text PRIMARY KEY,
  name text NOT NULL,
  major text NOT NULL,
  year text NOT NULL,
  skills text[] NOT NULL DEFAULT '{}',
  interests text[] NOT NULL DEFAULT '{}',
  availability text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  categories text[] NOT NULL,
  skills text[] NOT NULL DEFAULT '{}',
  weekly_hours integer NOT NULL CHECK (weekly_hours >= 1 AND weekly_hours <= 168),
  duration text NOT NULL,
  positions integer NOT NULL CHECK (positions >= 1 AND positions <= 500),
  expected_outcome text NOT NULL,
  status text NOT NULL CHECK (status IN ('open', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS applications (
  id text PRIMARY KEY,
  project_id text NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  student_id text NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  message text NOT NULL,
  status text NOT NULL CHECK (status IN ('Pending', 'Accepted', 'Rejected')),
  submitted_at timestamptz NOT NULL,
  example boolean NOT NULL DEFAULT false,
  UNIQUE (project_id, student_id)
);

CREATE TABLE IF NOT EXISTS resources (
  id text PRIMARY KEY,
  project_id text NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  type text NOT NULL CHECK (type IN ('Video', 'Article', 'Documentation', 'Exercise')),
  url text NOT NULL DEFAULT '',
  estimated_minutes integer NOT NULL CHECK (estimated_minutes >= 1 AND estimated_minutes <= 600),
  display_order integer NOT NULL CHECK (display_order >= 1 AND display_order <= 999),
  added_by_id text NOT NULL DEFAULT '',
  added_by_name text NOT NULL,
  added_by_affiliation text NOT NULL CHECK (added_by_affiliation IN ('Honda', 'OSU')),
  added_by_role text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL,
  example boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY,
  project_id text NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  host_name text NOT NULL,
  host_affiliation text NOT NULL CHECK (host_affiliation IN ('Honda', 'OSU')),
  starts_at timestamptz NOT NULL,
  type text NOT NULL CHECK (type IN ('Workshop', 'Group Training', 'One-on-One Mentoring')),
  meeting_url text NOT NULL,
  capacity integer NOT NULL CHECK (capacity >= 1 AND capacity <= 500),
  created_at timestamptz NOT NULL,
  example boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS progress (
  id text PRIMARY KEY,
  project_id text NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  resource_id text NOT NULL REFERENCES resources (id) ON DELETE CASCADE,
  participant_id text NOT NULL,
  completed boolean NOT NULL,
  updated_at timestamptz NOT NULL,
  example boolean NOT NULL DEFAULT false,
  UNIQUE (project_id, resource_id, participant_id)
);

CREATE TABLE IF NOT EXISTS registrations (
  id text PRIMARY KEY,
  session_id text NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  project_id text NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  participant_id text NOT NULL,
  participant_name text NOT NULL,
  participant_affiliation text NOT NULL CHECK (participant_affiliation IN ('Honda', 'OSU')),
  participant_kind text NOT NULL CHECK (participant_kind IN ('student', 'contributor')),
  registered_at timestamptz NOT NULL,
  example boolean NOT NULL DEFAULT false,
  UNIQUE (session_id, participant_id)
);

CREATE INDEX IF NOT EXISTS applications_project_idx ON applications (project_id);
CREATE INDEX IF NOT EXISTS applications_student_idx ON applications (student_id);
CREATE INDEX IF NOT EXISTS resources_project_idx ON resources (project_id);
CREATE INDEX IF NOT EXISTS sessions_project_idx ON sessions (project_id);
CREATE INDEX IF NOT EXISTS progress_participant_idx ON progress (project_id, participant_id);
CREATE INDEX IF NOT EXISTS registrations_session_idx ON registrations (session_id);
CREATE INDEX IF NOT EXISTS registrations_participant_idx ON registrations (project_id, participant_id);
