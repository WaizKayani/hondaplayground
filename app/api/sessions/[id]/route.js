import { handle, readJson } from "../../../../lib/server/http";
import { deleteSession, updateSession } from "../../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function PATCH(request, { params }) {
  return handle(async () => {
    const body = await readJson(request);
    return updateSession(params.id, body.session || body);
  });
}

export function DELETE(_request, { params }) {
  return handle(() => deleteSession(params.id));
}
