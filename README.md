# Honda × OSU AI Playground

Prototype student–engineer project matching demo developed through The Ohio State University's Center for Software Innovation in collaboration with Honda. Students browse projects, apply, and join a team when Honda accepts them. Each project includes a Learning Lab for preparation materials, training sessions, and progress.

The interface is unchanged from the local prototype. Shared records now live in PostgreSQL so the same projects, applications, teams, and learning activity are visible from more than one browser. There is still no authentication. Each browser keeps only the selected demo profile.

## Tech stack

- Next.js (App Router)
- React
- JavaScript
- Plain CSS
- PostgreSQL, locally for development and on private AWS RDS for the shared test site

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
- `npm run db:reset` restores the original projects, students, Sarah Chen's example membership, and the Learning Lab sample. Locally, the same action is available from **Reset Demo**. It clears other records for everyone using that database. The shared test server sets `DISABLE_PUBLIC_RESET=true`, so the public site rejects reset and hides the button.

The selected student profile remains in this browser's `localStorage`. Reset Demo clears that selection too.

## Shared test server

The AWS test site, private database, update steps, restart, migrations, cost, and rollback are documented in [DEPLOYMENT.md](DEPLOYMENT.md). The server environment uses the variable names in `.env.example`. Database credentials stay in AWS Secrets Manager and in the server's uncommitted `.env`.

`DATABASE_SSL=require` turns on TLS. `DATABASE_SSL_CA` points at the Amazon RDS CA bundle so Node can verify the server certificate. `RATE_LIMIT=true` limits API traffic. Set `NEXT_PUBLIC_DISABLE_RESET` and `RATE_LIMIT` before `npm run build`; Next.js includes those values in the build.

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

The shared test site for this branch is https://d1phh8lcwcbv7.cloudfront.net. See [DEPLOYMENT.md](DEPLOYMENT.md) for the AWS layout and how to update it.

https://hondaplayground.vercel.app is the earlier prototype. This branch does not change that Vercel project.
