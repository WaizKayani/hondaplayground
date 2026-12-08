import { handle, readJson } from "../../../../lib/server/http";
import { deleteResource, updateResource } from "../../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function PATCH(request, { params }) {
  return handle(async () => {
    const body = await readJson(request);
    return updateResource(params.id, body.resource || body);
  });
}

export function DELETE(_request, { params }) {
  return handle(() => deleteResource(params.id));
}
