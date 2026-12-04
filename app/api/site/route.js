import { NextResponse } from "next/server";
import { snapshot, change, demo } from "../../../lib/store.mjs";
import { allowed, login, sameOrigin } from "../../../lib/access.mjs";
export const dynamic = "force-dynamic";
const json = (data, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(req) {
  if (!allowed(req, "site")) return json({ locked: true }, 401);
  const admin = allowed(req, "admin"),
    state = await snapshot();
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
    const rev = await change(a.rev, a, a.actor, allowed(req, "admin"));
    return json({ ok: true, rev });
  } catch (e) {
    return json({ error: e.message }, 400);
  }
}
