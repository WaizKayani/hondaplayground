import pg from "pg";
import { loadEnv } from "../lib/server/env.js";
import { sslConfig } from "../lib/server/db.js";

loadEnv();

function quoteIdent(name) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new Error("DATABASE_URL uses an unsupported database name.");
  }
  return `"${name}"`;
}

async function ensureDatabase() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  }
  const url = new URL(databaseUrl);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!database || database === "postgres") {
    throw new Error("DATABASE_URL must name an application database.");
  }
  const admin = new URL(databaseUrl);
  admin.pathname = "/postgres";
  const client = new pg.Client({
    connectionString: admin.toString(),
    ssl: sslConfig(),
  });
  await client.connect();
  try {
    const existing = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [database]
    );
    if (!existing.rows[0]) {
      await client.query(`CREATE DATABASE ${quoteIdent(database)}`);
      console.log(`Created database ${database}`);
    }
  } finally {
    await client.end();
  }
}

const { migrate } = await import("./migrate.mjs");
const { seedIfEmpty } = await import("../lib/server/seed.js");
const { getPool } = await import("../lib/server/db.js");

try {
  await ensureDatabase();
  await migrate();
  const seeded = await seedIfEmpty();
  console.log(seeded ? "Seeded demo data." : "Database already has data.");
  await getPool().end();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
