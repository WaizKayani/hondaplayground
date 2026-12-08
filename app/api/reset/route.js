import { handle, json } from "../../../lib/server/http";
import { resetDemo } from "../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function POST() {
  if (process.env.DISABLE_PUBLIC_RESET === "true") {
    return json({ error: "Reset is disabled on this server." }, 403);
  }
  return handle(() => resetDemo());
}
