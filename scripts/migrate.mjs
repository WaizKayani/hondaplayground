import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { loadEnv } from "../lib/server/env.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(here, "../db/migrations");

loadEnv();

function sqlStatements(sql) {
  return sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((part) => part.trim())
    .filter((part) =>
      part.split(/\r?\n/).some((line) => {
        const trimmed = line.trim();
        return trimmed && !trimmed.startsWith("--");
      })
    );
}

export async function migrate() {
  const { getPool } = await import("../lib/server/db.js");
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  const files = fs
    .readdirSync(migrationsDir)
    .filter((name) => name.endsWith(".sql") && !name.startsWith("._"))
    .sort();
  for (const file of files) {
    const applied = await pool.query(
      "SELECT 1 FROM schema_migrations WHERE id = $1",
      [file]
    );
    if (applied.rows[0]) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const statement of sqlStatements(sql)) {
        await client.query(statement);
      }
      await client.query("INSERT INTO schema_migrations (id) VALUES ($1)", [file]);
      await client.query("COMMIT");
      console.log(`Applied ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

const isDirect =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirect) {
  migrate()
    .then(async () => {
      const { getPool } = await import("../lib/server/db.js");
      await getPool().end();
    })
    .catch((error) => {
      console.error(error.message || error);
      process.exit(1);
    });
}
