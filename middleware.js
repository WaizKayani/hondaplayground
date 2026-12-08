import { NextResponse } from "next/server";

const hits = new Map();
const WINDOW_MS = 60 * 1000;
const READ_LIMIT = 120;
const WRITE_LIMIT = 30;

function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "unknown";
}

export function middleware(request) {
  if (process.env.RATE_LIMIT !== "true") return NextResponse.next();

  const now = Date.now();
  const writing = !["GET", "HEAD", "OPTIONS"].includes(request.method);
  const limit = writing ? WRITE_LIMIT : READ_LIMIT;
  const key = `${clientIp(request)}:${writing ? "w" : "r"}`;
  const recent = (hits.get(key) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= limit) {
    return NextResponse.json(
      { error: "Too many requests. Wait a moment and try again." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": "60",
        },
      }
    );
  }
  recent.push(now);
  hits.set(key, recent);
  return NextResponse.next();
}

export const config = {
  matcher: "/api/:path*",
};
