import { neon } from "@neondatabase/serverless";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { seed, apply, upgrade } from "./site.mjs";
export const demo = !process.env.DATABASE_URL && !process.env.VERCEL;
const demoDir = process.env.DEMO_DATA_DIR || ".local";
export async function snapshot() {
  if (demo) {
    mkdirSync(demoDir, { recursive: true });
    const db = new DatabaseSync(demoDir + "/site.sqlite");
    try {
      db.exec(
        "CREATE TABLE IF NOT EXISTS site (id INTEGER PRIMARY KEY, rev INTEGER, body TEXT)",
      );
      db.prepare("INSERT OR IGNORE INTO site VALUES(1,0,?)").run(
        JSON.stringify(seed(true, process.env.SITE_TIMEZONE)),
      );
      const r = db.prepare("SELECT * FROM site WHERE id=1").get();
      return { rev: r.rev, body: upgrade(JSON.parse(r.body)) };
    } finally {
      db.close();
    }
  }
  const sql = neon(process.env.DATABASE_URL);
  await sql`INSERT INTO finishing_site(id,rev,body) VALUES(1,0,${JSON.stringify(seed(false, process.env.SITE_TIMEZONE))}::jsonb) ON CONFLICT DO NOTHING`;
  const row = (await sql`SELECT rev,body FROM finishing_site WHERE id=1`)[0];
  return { ...row, body: upgrade(row.body) };
}
export async function change(rev, a, actor, admin) {
  const current = await snapshot();
  if (current.rev !== rev) throw Error("Board changed. Review and try again.");
  const body = JSON.stringify(apply(current.body, a, actor, admin));
  let saved;
  if (demo) {
    const db = new DatabaseSync(demoDir + "/site.sqlite");
    try {
      saved = db
        .prepare("UPDATE site SET body=?, rev=rev+1 WHERE id=1 AND rev=?")
        .run(body, rev).changes;
    } finally {
      db.close();
    }
  } else {
    const sql = neon(process.env.DATABASE_URL);
    saved = (
      await sql`UPDATE finishing_site SET body=${body}::jsonb,rev=rev+1 WHERE id=1 AND rev=${rev} RETURNING rev`
    ).length;
  }
  if (!saved) throw Error("Board changed. Review and try again.");
  return rev + 1;
}
