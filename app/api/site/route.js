import { NextResponse } from "next/server";
import { snapshot, change, revision, demo } from "../../../lib/store.mjs";
import { allowed, login, sameOrigin } from "../../../lib/access.mjs";
export const dynamic = "force-dynamic";
const json = (data, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(req) {
  if (!allowed(req, "site")) return json({ locked: true }, 401);
  const admin = allowed(req, "admin");
  // Polling sends the version it already has; if nothing changed, answer with a few bytes.
  const have = new URL(req.url).searchParams.get("rev");
  if (have !== null && have !== "") {
    const rev = await revision();
    if (String(rev) === have) return json({ unchanged: true, rev, admin, demo });
  }
  const state = await snapshot();
  if (!admin) delete state.body.drafts;
  return json({ ...state, admin, demo });
}
export async function POST(req) {
  try {
    if (!sameOrigin(req)) return json({ error: "Origin rejected" }, 403);
    const a = await req.json();
    if (a.op === "access" || a.op === "unlock") {
      if (a.op === "unlock" && !allowed(req, "site"))
        return json({ error: "Project access required" }, 403);
      const r = json({ ok: true });
      login(r, a.op === "access" ? "site" : "admin", a.key);
      return r;
    }
    if (!allowed(req, "site"))
      return json({ error: "Project access required" }, 403);
    if (a.op === "lock") {
      const r = json({ ok: true });
      r.cookies.delete("admin");
      return r;
    }
    const admin = allowed(req, "admin");
    const saved = await change(a.rev, a, a.actor, admin);
    if (!admin) delete saved.body.drafts;
    // The saved site comes back with the answer, so the phone doesn't download it again.
    return json({ ok: true, rev: saved.rev, body: saved.body, admin, demo });
  } catch (e) {
    return json({ error: e.message }, 400);
  }
}
