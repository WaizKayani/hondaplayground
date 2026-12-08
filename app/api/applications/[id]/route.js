import { handle, readJson } from "../../../../lib/server/http";
import { setApplicationStatus } from "../../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function PATCH(request, { params }) {
  return handle(async () => {
    const body = await readJson(request);
    return setApplicationStatus(params.id, body.status);
  });
}
