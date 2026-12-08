import { loadEnv } from "../lib/server/env.js";

loadEnv();

const { seedDemoData } = await import("../lib/server/seed.js");
const { getPool } = await import("../lib/server/db.js");

try {
  await seedDemoData();
  console.log("Restored demo data.");
  await getPool().end();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
