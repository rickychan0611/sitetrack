// Run after npm run build. Uses an isolated server and synthetic SQLite fixture.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";
import { seed, apply, shiftDay, formatSiteDay } from "../lib/site.mjs";
import { password } from "../lib/access.mjs";

const dir = await mkdtemp(join(tmpdir(), "supervisor-test-"));
const db = new DatabaseSync(join(dir, "site.sqlite"));
const fixture = seed(true, "UTC", false);
const today = fixture.tasks[0].when, yesterday = shiftDay(today, -1);
const oldTask = fixture.tasks[3];
oldTask.crew = ["Sam"];
oldTask.when = yesterday;
apply(fixture, {op: "step", id: oldTask.id, index: 0, done: true}, "Sam", false, new Date(yesterday + "T12:00Z"));
apply(fixture, {op: "dispatch", id: oldTask.id, crew: [], when: today}, "Alex", true, new Date(today + "T12:00Z"));
fixture.name = "Test project";
db.exec("CREATE TABLE site (id INTEGER PRIMARY KEY, rev INTEGER, body TEXT)");
db.prepare("INSERT INTO site VALUES(1,0,?)").run(JSON.stringify(fixture));
db.close();
const port = process.env.TEST_PORT || "3418";
const base = "http://127.0.0.1:" + port;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, DATABASE_URL: "", VERCEL: "", DEMO_DATA_DIR: dir },
  stdio: "inherit",
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100 && server.exitCode === null; i++) {
    const state = await fetch(base + "/api/site").then(r => r.json()).catch(() => null);
    if (state?.body.tasks[2]?.id === fixture.tasks[2].id) { ready = true; break; }
    await delay(200);
  }
  assert.ok(ready, "Isolated server is ready");
  const denied = await fetch(base + "/api/site", {
    method: "POST", headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ op: "supervisorStatus", id: fixture.tasks[2].id, state: "Completed", rev: 0, actor: "Alex", admin: true }),
  });
  assert.equal((await denied.json()).error, "Supervisor access required");
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/chromium", args: ["--no-sandbox"] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "share", { configurable: true, value: async (payload) => {
      window.sharedReport = payload;
      if (window.cancelShare) throw new DOMException("Cancelled", "AbortError");
    } });
  });
  const page = await context.newPage();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const button = name => page.getByRole("button", { name, exact: true });
  async function nav(name) { await button("Open menu").click(); await button(name).click(); }
  async function unit() {
    for (const label of ["Floor 6", "Section C", "Window sill", "Unit 608"]) {
      await page.locator("summary:visible > .ss-title").filter({ hasText: label }).first().click({ position: { x: 3, y: 8 } });
    }
  }
  async function save(label, root = page) {
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url() === base + "/api/site" && r.request().method() === "POST"),
      root.getByRole("button", { name: label, exact: true }).click(),
    ]);
    assert.ok(response.ok(), await response.text());
  }
  await page.goto(base);
  await button("Alex").click();
  await nav("Supervisor controls");
  await page.getByLabel("Supervisor key").fill(password("admin"));
  await save("Unlock controls");
  await unit();
  const group = page.getByRole("group", { name: "Window sill", exact: true });
  async function selectStatus(state) {
    await group.getByLabel("Task status").selectOption(state);
    if (state === "Completed") await group.getByLabel("Actual worker (optional)").selectOption("Sam");
    if (state === "Blocked") await group.getByLabel("Reason (optional)").fill("Fixture inspection");
    await save("Save status", group);
    if (state) await group.getByText(state + " · Supervisor override", { exact: true }).waitFor();
  }
  for (const state of ["Assigned", "In progress", "Blocked", "Unassigned", "Completed"]) {
    await selectStatus(state);
    await page.reload();
    await nav("Supervisor controls");
    await unit();
    assert.equal(await group.getByLabel("Task status").inputValue(), state);
  }
  await group.getByText("Completed · Supervisor override", { exact: true }).waitFor();
  await group.getByRole("button", { name: "Edit assignment" }).click();
  const dialog = page.getByRole("dialog");
  assert.equal(await dialog.locator("input:checked").count(), 0);
  await dialog.getByLabel("Sam").check();
  await dialog.getByLabel("Alex").check();
  await save("Save", dialog);
  await nav("My jobs for today");
  await page.locator("article").filter({ hasText: "Window sill" }).getByText(/Completed/).waitFor();
  await nav("Site status");
  await page.getByLabel("Filter board").fill("608");
  await page.getByText("Window sill · Completed (Supervisor override)", { exact: true }).waitFor();
  await nav("Send today’s report");
  const log = await page.locator("pre").innerText();
  assert.match(log, /- Window sill \(Unit 608\)/);
  assert.match(log, /On-site personnel: Alex, Jo, Sam/);
  assert.doesNotMatch(log.split("On-site personnel:")[1].split("\n").slice(1).join("\n"), /Alex|Sam|Jo/);
  await button("Copy report").click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), log);
  assert.ok(await button("Next day").isDisabled());
  await button("Previous day").click();
  assert.ok(await button("Copy report").evaluate((el) => el.getBoundingClientRect().top < innerHeight));
  const historical = await page.locator("pre").innerText();
  assert.ok(historical.includes(formatSiteDay(yesterday)));
  assert.match(historical, /On-site personnel: Sam/);
  assert.match(historical, /- Baseboard/);
  await button("Copy report").click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), historical);
  await page.getByRole("status").filter({hasText:"Report copied"}).waitFor();
  await button("Share").click();
  assert.deepEqual(await page.evaluate(() => window.sharedReport), { text: historical });
  await page.evaluate(() => { window.cancelShare = true; });
  await button("Share").click();
  assert.equal(await page.getByText("Sharing unavailable. Use Copy report.").count(), 0);
  await page.evaluate(() => { Object.defineProperty(navigator, "share", {value: undefined}); });
  await button("Previous day").click();
  assert.equal(await button("Share").count(), 0);
  assert.ok(await button("Copy report").isVisible());
  assert.equal(await page.getByLabel("Report date").inputValue(), shiftDay(today, -2));
  await page.getByLabel("Report date").fill(yesterday);
  assert.equal(await page.locator("pre").innerText(), historical);
  await button("Next day").click();
  assert.equal(await page.locator("pre").innerText(), log);
  const observer = await page.context().newPage();
  await observer.goto(base);
  await observer.getByRole("button", { name: "Open menu" }).click();
  await observer.getByRole("button", { name: "Send today’s report" }).click();
  await observer.locator("pre").filter({hasText: /Window sill/}).waitFor();
  await nav("Supervisor controls");
  await unit();
  await selectStatus("Unassigned");
  await group.getByText("Crew · Sam, Alex").or(group.getByText("Crew · Alex, Sam")).waitFor();
  await nav("Send today’s report");
  assert.match(await page.locator("pre").innerText(), /No completed work recorded/);
  await observer.locator("pre").filter({hasText: /No completed work recorded/}).waitFor({timeout: 12000});
  await nav("My jobs for today");
  const job = page.locator("article").filter({ hasText: "Window sill" });
  await save("Fit sill", job);
  await job.getByText(/Unassigned .*Supervisor override/).waitFor();
  await nav("Supervisor controls");
  await unit();
  await selectStatus("");
  await group.getByText("Completed · Automatic").waitFor();
  const state = await fetch(base + "/api/site").then(r => r.json());
  assert.deepEqual(state.body.tasks[2].crew.sort(), ["Alex", "Sam"]);
  console.log("PASS protected API, unassigned task, worker attribution, reload, all five statuses after reload, independent assignments, Today, Board, report, staff edit and clear");
} finally {
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
  await rm(dir, { recursive: true, force: true });
}
