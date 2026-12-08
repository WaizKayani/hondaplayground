import fs from "fs";
import pg from "pg";
import { loadEnv } from "./env.js";

const { Pool } = pg;

loadEnv();

const globalForPg = globalThis;

export function sslConfig() {
  if (process.env.DATABASE_SSL !== "require") return undefined;
  const ssl = {
    rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
  };
  if (process.env.DATABASE_SSL_CA) {
    ssl.ca = fs.readFileSync(process.env.DATABASE_SSL_CA, "utf8");
  }
  return ssl;
}

export function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set.");
  }
  if (!globalForPg.__hondaPool) {
    globalForPg.__hondaPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: sslConfig(),
      max: 10,
    });
  }
  return globalForPg.__hondaPool;
}

export async function withTransaction(work) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // The original error is the one the caller needs.
    }
    throw error;
  } finally {
    client.release();
  }
}
