import { put, get } from "@vercel/blob";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { allowed, sameOrigin } from "../../../lib/access.mjs";
import { demo } from "../../../lib/store.mjs";
const types = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};
export async function POST(req) {
  if (!sameOrigin(req) || !allowed(req, "site"))
    return new Response("Access required", { status: 403 });
  const form = await req.formData(),
    f = form.get("file"),
    plan = form.get("kind") === "plan";
  if (plan && !allowed(req, "admin"))
    return new Response("Supervisor required", { status: 403 });
  if (
    !f ||
    !types[f.type] ||
    (!plan && f.type === "application/pdf") ||
    f.size > 4e6 ||
    !f.size
  )
    return new Response("Choose JPG, PNG or plan PDF up to 4 MB", {
      status: 400,
    });
  const path =
    (plan ? "plan" : "photo") + "-" + crypto.randomUUID() + "." + types[f.type];
  if (demo) {
    await mkdir(".local/files", { recursive: true });
    await writeFile(".local/files/" + path, Buffer.from(await f.arrayBuffer()));
  } else await put(path, f, { access: "private", contentType: f.type });
  return Response.json({ path });
}
export async function GET(req) {
  const name = new URL(req.url).searchParams.get("name") || "";
  if (
    !allowed(req, "site") ||
    !/^(plan|photo)-[a-f0-9-]{36}\.(pdf|jpg|png)$/.test(name) ||
    (name.startsWith("plan") && !allowed(req, "admin"))
  )
    return new Response("Unavailable", { status: 403 });
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "attachment",
    "Content-Type": "application/octet-stream",
  };
  try {
    if (demo)
      return new Response(await readFile(".local/files/" + name), { headers });
    const b = await get(name, { access: "private" });
    return b?.stream
      ? new Response(b.stream, { headers })
      : new Response(null, { status: 404 });
  } catch {
    return new Response(null, { status: 404 });
  }
}
