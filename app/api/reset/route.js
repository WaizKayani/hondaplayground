import { handle } from "../../../lib/server/http";
import { resetDemo } from "../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function POST() {
  return handle(() => resetDemo());
}
