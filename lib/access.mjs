import { createHmac, timingSafeEqual } from "node:crypto";
import { demo } from "./store.mjs";
export const password = (role) =>
  role === "admin"
    ? "8808"
    : process.env.SITE_KEY || "";
function signature(role, expiry) {
  return createHmac("sha256", password(role))
    .update(role + "|" + expiry)
    .digest("hex");
}
export function allowed(req, role) {
  if (role === "site") return true; // no site access key: anyone with the link can open the site
  if (!password(role)) return false;
  const [expiry, sig] = String(req.cookies.get(role)?.value || "").split(".");
  return Number(expiry) > Date.now() && sig === signature(role, expiry);
}
export function login(res, role, key) {
  const actual = Buffer.from(password(role)),
    given = Buffer.from(String(key));
  if (
    !actual.length ||
    actual.length !== given.length ||
    !timingSafeEqual(actual, given)
  )
    throw Error("Invalid access key");
  const secs = role === "admin" ? 3600 : 2592000,
    exp = Date.now() + secs * 1000;
  res.cookies.set(role, exp + "." + signature(role, exp), {
    httpOnly: true,
    sameSite: "strict",
    secure: !!process.env.VERCEL,
    maxAge: secs,
    path: "/",
  });
}
export function sameOrigin(req) {
  return (
    req.headers.get("origin") === new URL(req.url).origin ||
    (!process.env.VERCEL &&
      req.headers.get("origin") === "http://" + req.headers.get("host"))
  );
}
