import { NextResponse } from "next/server";
import { StoreError } from "./errors.js";

export function json(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function fail(error) {
  if (error instanceof StoreError) {
    return json({ error: error.message }, error.status);
  }

  const code = error?.code;
  if (code === "ECONNREFUSED" || code === "ENOTFOUND") {
    return json(
      {
        error:
          "Could not reach PostgreSQL. Start the database and run npm run db:setup.",
      },
      500
    );
  }
  if (code === "3D000" || code === "42P01") {
    return json(
      { error: "Database schema is missing. Run npm run db:setup." },
      500
    );
  }
  if (code === "28P01") {
    return json({ error: "Database login failed. Check DATABASE_URL." }, 500);
  }
  if (String(error?.message || "").includes("DATABASE_URL")) {
    return json(
      {
        error:
          "Database is not configured. Set DATABASE_URL and run npm run db:setup.",
      },
      500
    );
  }

  console.error(error);
  return json({ error: "The server could not complete that request." }, 500);
}

export function handle(work) {
  return Promise.resolve()
    .then(work)
    .then((data) => json(data))
    .catch((error) => fail(error));
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    throw new StoreError("Request body must be JSON.");
  }
}
