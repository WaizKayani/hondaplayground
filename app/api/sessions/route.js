import { handle, readJson } from "../../../lib/server/http";
import { createSession } from "../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function POST(request) {
  return handle(async () => {
    const body = await readJson(request);
    return createSession(body.projectId, body.session);
  });
}
