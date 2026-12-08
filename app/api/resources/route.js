import { handle, readJson } from "../../../lib/server/http";
import { createResource } from "../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function POST(request) {
  return handle(async () => {
    const body = await readJson(request);
    return createResource(body.projectId, body.resource, body.actor);
  });
}
