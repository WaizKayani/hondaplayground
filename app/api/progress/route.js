import { handle, readJson } from "../../../lib/server/http";
import { setResourceCompletion } from "../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function PUT(request) {
  return handle(async () => setResourceCompletion(await readJson(request)));
}
