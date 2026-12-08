import { handle, readJson } from "../../../lib/server/http";
import { createProject } from "../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function POST(request) {
  return handle(async () => createProject(await readJson(request)));
}
