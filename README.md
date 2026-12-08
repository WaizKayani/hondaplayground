# Honda × OSU AI Playground

Prototype student–engineer project matching demo developed through The Ohio State University's Center for Software Innovation in collaboration with Honda. Students browse projects, apply, and join a team when Honda accepts them. Each project includes a Learning Lab for preparation materials, training sessions, and progress.

The interface is unchanged from the local prototype. Shared records now live in PostgreSQL so the same projects, applications, teams, and learning activity are visible from more than one browser. There is still no authentication. Each browser keeps only the selected demo profile.

## Tech stack

- Next.js (App Router)
- React
- JavaScript
- Plain CSS
- PostgreSQL, including a later AWS RDS connection through `DATABASE_URL`

Teams are not a separate table. A team is the set of applications Honda has accepted for a project.

## Local setup

Install and start PostgreSQL 16 if it is not already running:

```bash
brew install postgresql@16
brew services start postgresql@16
```

If `psql` is not on your PATH:

```bash
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"
```

Install dependencies, create the local database, apply migrations, and load the demo records:

```bash
npm install
cp .env.example .env
npm run db:setup
npm run dev
```

Open [http://localhost:43123](http://localhost:43123).

`.env` stays on this machine. `.env.example` is the only environment file committed, and it contains no password.

### Database commands

- `npm run db:setup` creates the database named in `DATABASE_URL` if needed, applies `db/migrations`, and seeds the demo when the student table is empty.
- `npm run db:migrate` applies migrations only.
- `npm run db:reset` restores the original projects, students, Sarah Chen's example membership, and the Learning Lab sample. The same action is available from **Reset Demo** in the app. It clears other records for everyone using this database.

The selected student profile remains in this browser's `localStorage`. Reset Demo clears that selection too.

## AWS RDS later

Do not create AWS resources for this step. When an RDS PostgreSQL instance exists, point the server at it with the same variable and turn on TLS:

```bash
DATABASE_URL=postgresql://USER:PASSWORD@your-instance.region.rds.amazonaws.com:5432/honda_playground
DATABASE_SSL=require
```

Keep that URL in the server environment, not in the repository. Then run `npm run db:migrate` against it. Set `DATABASE_SSL_REJECT_UNAUTHORIZED=false` only when the RDS certificate chain is not available to Node.

## What is stored

- Students and the demo profiles
- Projects
- Applications, which also define project teams
- Learning resources
- Training and mentoring sessions
- Session registrations, including capacity and duplicate checks
- Resource completion

The server validates project, student, application, resource, and session input. Registration checks run inside a database transaction so two people cannot take the last seat. Students can track progress and register only after Honda accepts them onto that project.

## Checks

With the app running:

```bash
npm run test:workflows
```

By default the script calls `http://127.0.0.1:43125`. Override it with `TEST_BASE_URL` if the app is on another port.

```bash
npm run lint
npm run build
```

## Deployment

The previous static prototype is deployed at https://hondaplayground.vercel.app. This branch does not deploy and does not create cloud resources.
