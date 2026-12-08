import { handle, readJson } from "../../../../lib/server/http";
import { setProjectStatus, updateProject } from "../../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function PATCH(request, { params }) {
  return handle(async () => {
    const body = await readJson(request);
    if (body.statusOnly) {
      return setProjectStatus(params.id, body.status);
    }
    return updateProject(params.id, body);
  });
}
