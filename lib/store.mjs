import { neon } from "@neondatabase/serverless";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { seed, apply, upgrade } from "./site.mjs";
export const demo = !process.env.DATABASE_URL && !process.env.VERCEL;
const demoDir = process.env.DEMO_DATA_DIR || ".local";

// The whole site is one row. To keep database transfer low, a warm server keeps the
// last copy it read or wrote in memory and only downloads the row again when the
// version number (rev) in the database has changed.
let cache = null; // { rev, json } — json is the stored body as text
const fromCache = () => ({ rev: cache.rev, body: upgrade(JSON.parse(cache.json)) });

function demoDb() {
  mkdirSync(demoDir, { recursive: true });
  const db = new DatabaseSync(demoDir + "/site.sqlite");
  db.exec("CREATE TABLE IF NOT EXISTS site (id INTEGER PRIMARY KEY, rev INTEGER, body TEXT)");
  db.prepare("INSERT OR IGNORE INTO site VALUES(1,0,?)").run(JSON.stringify(seed(true, process.env.SITE_TIMEZONE)));
  return db;
}

// Just the version number: a few bytes instead of the whole site.
export async function revision() {
  if (demo) {
    const db = demoDb();
    try {
      return db.prepare("SELECT rev FROM site WHERE id=1").get().rev;
    } finally {
      db.close();
    }
  }
  const sql = neon(process.env.DATABASE_URL);
  let row = (await sql`SELECT rev FROM finishing_site WHERE id=1`)[0];
  if (!row) {
    // First run only: create the site row.
    await sql`INSERT INTO finishing_site(id,rev,body) VALUES(1,0,${JSON.stringify(seed(false, process.env.SITE_TIMEZONE))}::jsonb) ON CONFLICT DO NOTHING`;
    row = (await sql`SELECT rev FROM finishing_site WHERE id=1`)[0];
  }
  return row.rev;
}

export async function snapshot() {
  if (demo) {
    const db = demoDb();
    try {
      const r = db.prepare("SELECT rev, body FROM site WHERE id=1").get();
      return { rev: r.rev, body: upgrade(JSON.parse(r.body)) };
    } finally {
      db.close();
    }
  }
  const rev = await revision();
  if (cache?.rev === rev) return fromCache();
  const sql = neon(process.env.DATABASE_URL);
  const row = (await sql`SELECT rev, body::text AS json FROM finishing_site WHERE id=1`)[0];
  cache = { rev: row.rev, json: row.json };
  return fromCache();
}

// Apply one change and save it. Returns the new version and the saved site,
// so the phone doesn't need to download it again.
export async function change(rev, a, actor, admin) {
  const current = await snapshot();
  if (current.rev !== rev) throw Error("Board changed. Review and try again.");
  const next = apply(current.body, a, actor, admin);
  const json = JSON.stringify(next);
  let saved;
  if (demo) {
    const db = demoDb();
    try {
      saved = db.prepare("UPDATE site SET body=?, rev=rev+1 WHERE id=1 AND rev=?").run(json, rev).changes;
    } finally {
      db.close();
    }
  } else {
    const sql = neon(process.env.DATABASE_URL);
    saved = (await sql`UPDATE finishing_site SET body=${json}::jsonb,rev=rev+1 WHERE id=1 AND rev=${rev} RETURNING rev`).length;
  }
  if (!saved) throw Error("Board changed. Review and try again.");
  if (!demo) cache = { rev: rev + 1, json };
  return { rev: rev + 1, body: JSON.parse(json) };
}
