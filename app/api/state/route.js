import { handle } from "../../../lib/server/http";
import { getState } from "../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function GET() {
  return handle(() => getState());
}
