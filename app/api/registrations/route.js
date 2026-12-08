import { handle, readJson } from "../../../lib/server/http";
import { cancelRegistration, registerForSession } from "../../../lib/server/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function POST(request) {
  return handle(async () => registerForSession(await readJson(request)));
}

export function DELETE(request) {
  const url = new URL(request.url);
  return handle(() =>
    cancelRegistration({
      sessionId: url.searchParams.get("sessionId"),
      participantId: url.searchParams.get("participantId"),
    })
  );
}
