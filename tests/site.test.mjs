import test from "node:test";
import assert from "node:assert/strict";
import { seed, apply, section, layouts, report, day, status, carried, taskStatuses, workOn, unitType, unitTypes, specsOf, unitSteps } from "../lib/site.mjs";
// The "completed" part of a daily report: everything before the later sections.
const done = (log) => log.split(/\n\n\d+\. (?=Not finished|Blocked|Due in|By person|Planned for|Site Cleaning)/)[0];
test("section suffixes and layout are independent", () => {
  assert.deepEqual(
    Array.from({ length: 16 }, (_, i) => section(String(601 + i))),
    [
      "C",
      "C",
      "D",
      "D",
      "D",
      "D",
      "C",
      "C",
      "B",
      "B",
      "B",
      "A",
      "A",
      "A",
      "A",
      "B",
    ],
  );
  assert.equal(layouts["606"], layouts["609"]);
});
test("shared progress survives leave, undo and stale membership", () => {
  const s = seed(true, "UTC", false),
    t = s.tasks[0],
    action = (op, actor, extra = {}) =>
      apply(s, { id: t.id, op, ...extra }, actor, false);
  action("join", "Jo");
  action("step", "Jo", { index: 0, done: true });
  action("leave", "Jo");
  assert.equal(t.steps[0].done, true);
  assert.deepEqual(t.crew, ["Alex"]);
  assert.throws(() => action("step", "Jo", { index: 0, done: false }));
  action("step", "Alex", { index: 0, done: false });
  assert.equal(t.steps[0].done, false);
});
test("draft publication is protected, append-only and single-use", () => {
  const s = seed(true, "UTC", false),
    a = {
      op: "draft",
      rows: [
        {
          unit: "609",
          category: "Hardware",
          title: "Bathroom hardware",
          steps: ["Fit hook"],
        },
      ],
    };
  assert.throws(() => apply(s, a, "Jo", false));
  apply(s, a, "Jo", true);
  const publish = { op: "publish", draftId: s.drafts[0].id };
  apply(s, publish, "Jo", true);
  assert.equal(s.tasks.length, 5);
  assert.throws(() => apply(s, publish, "Jo", true));
});
test("date boundaries, punch/extra removed and blocked work", () => {
  assert.equal(
    day(new Date("2026-12-04T03:00Z"), "America/Toronto"),
    "2026-12-03",
  );
  const s = seed(true, "UTC", false),
    t = s.tasks[0];
  apply(s, { op: "block", id: t.id, note: "Missing stock" }, "Alex", false);
  assert.throws(() => apply(s, { op: "extra", category: "Cleaning", unit: "609", location: "Entry", title: "Sweep" }, "Jo", false), /Unknown action/);
  // Blockers are reported with their reason, not as completed work.
  assert.match(report(s), /Blocked\n- Entry casing \(Unit 606\) — Missing stock · Alex/);
  assert.match(report(s), /No completed work recorded/);
  assert.equal(s.tasks.filter((t) => t.kind === "Install").length, 4);
});

test("all supervisor statuses preserve steps, blockers and crew until automatic status resumes", () => {
  const s = seed(true, "UTC", false), task = s.tasks[0];
  task.steps[0].done = true;
  task.crew.push("Jo");
  task.block = { note: "Inspect finish", photo: "" };
  const original = structuredClone(task);
  for (const state of taskStatuses) {
    const action = { op: "supervisorStatus", id: task.id, state };
    assert.throws(() => apply(s, action, "Alex", false), /Supervisor access/);
    apply(s, action, "Alex", true);
    const count = s.events.length;
    apply(s, action, "Alex", true);
    assert.equal(s.events.length, count);
    assert.equal(status(task), state);
    assert.equal(done(report(s)).includes("- Unit 606:"), state === "Completed");
    assert.equal(carried(task, "2099-01-01"), false); // nothing carries over
  }
  apply(s, { op: "supervisorStatus", id: task.id, state: null }, "Alex", true);
  assert.deepEqual(task, original);
  assert.equal(status(task), "Blocked");
  assert.throws(() => apply(s, { op: "supervisorStatus", id: task.id, state: "Other" }, "Alex", true));
});

test("daily log separates dated assignments from completed jobs and subitems", () => {
  const s = seed(true, "UTC", false);
  const [multi, single, open, old] = s.tasks;
  const today = "2030-06-02", yesterday = "2030-06-01";
  multi.when = single.when = open.when = today;
  old.when = yesterday;
  old.crew = ["Sam"];
  const set = (task, op, args, on = today) => apply(s, { id: task.id, op, ...args }, "Alex", true, new Date(on + "T12:00Z"));
  set(old, "supervisorStatus", { state: "Completed" }, yesterday);
  set(multi, "step", { index: 0, done: true });
  set(open, "supervisorStatus", { state: "Completed", worker: "Sam" });
  const partial = report(s, today);
  // Sam was named as the worker when the supervisor set Completed, so Sam is credited.
  assert.match(partial, /On-site personnel: Alex, Jo, Sam\n/);
  assert.match(done(partial), /- Unit 606: fit casing \(partly\)/);
  assert.match(done(partial), /^- Unit 608: .+$/m);
  assert.doesNotMatch(done(partial), /Unit 608.*partly/);
  assert.doesNotMatch(done(partial), /Unit 607|Baseboard|finish joints/);
  // Unfinished assigned work and per-person totals are listed too.
  assert.match(partial, /Not finished\n- Entry casing \(Unit 606\) — 1 of 2 items · Alex\n- Bypass handle \(Unit 607\) — 0 of 1 item · Jo/);
  assert.match(partial, /By person\n- Alex: 1 job · 0 finished · 1 item done today\n- Jo: 1 job · 0 finished · 0 items done today\n- Sam: 1 job · 1 finished · 1 item done today/);
  set(multi, "step", { index: 1, done: true });
  // Finished today: one line for the whole job, no "(partly)".
  assert.equal(done(report(s, today)).match(/- Unit 606:/g).length, 1);
  assert.match(done(report(s, today)), /- Unit 606: fit casing, finish joints\n/);
  set(open, "supervisorStatus", { state: "Unassigned" });
  set(multi, "block", { note: "Inspection" });
  assert.match(report(s, today), /No completed work recorded/);
  assert.match(done(report(s, yesterday)), /Baseboard\n- Unit 609: /);
});

test("later crew changes and reopening preserve the prior day's report", () => {
  const s = seed(true, "America/Vancouver", false);
  const task = s.tasks[0];
  task.when = "2030-03-10";
  const edit = (op, args, time) => apply(s, {id: task.id, op, ...args}, "Alex", true, new Date(time));
  edit("step", {index: 0, done: true}, "2030-03-11T06:58Z");
  edit("step", {index: 1, done: true}, "2030-03-11T06:59Z");
  const closed = report(s, "2030-03-10");
  assert.match(closed, /Date: Sun, Mar 10\n/);
  assert.match(closed, /On-site personnel: Alex\n/);
  assert.match(closed, /- Unit 606: /);
  edit("step", {index: 1, done: false}, "2030-03-11T07:01Z");
  edit("dispatch", {when: "2030-03-11", crew: ["Sam"]}, "2030-03-11T07:02Z");
  assert.equal(done(report(s, "2030-03-10")), done(closed));
  assert.match(report(s, "2030-03-11"), /On-site personnel: Sam\n\nNo completed work recorded/);
});

test("one-day tasks stay on their date, never carry over, and keep history", () => {
  const s = seed(true, "UTC", false);
  const at = (d) => new Date(d + "T18:00Z");
  const add = { op: "oneDay", floor: "6", section: "D", title: "Clean hallway", when: "2030-05-01", crew: ["Jo"] };
  assert.throws(() => apply(s, add, "Alex", false, at("2030-05-01")), /Supervisor/);
  assert.throws(() => apply(s, { ...add, crew: [] }, "Alex", true, at("2030-05-01")), /at least one/);
  apply(s, add, "Alex", true, at("2030-04-30"));
  const t = s.tasks.at(-1);
  assert.equal(t.oneDay, true);
  assert.equal(t.when, "2030-05-01");
  assert.equal(t.category, "One-day tasks");
  assert.ok(!s.tasks.some((x) => x !== t && x.category === "Clean hallway"));
  // Not on the list the day before, on the list that day, gone the day after.
  assert.equal(workOn(s, "Jo", "2030-04-30").some((x) => x.task === t), false);
  assert.equal(workOn(s, "Jo", "2030-05-01").some((x) => x.task === t), true);
  assert.equal(carried(t, "2030-05-02"), false);
  assert.equal(workOn(s, "Jo", "2030-05-02").some((x) => x.task === t), false);
  // A past one-day task cannot be moved; it is scheduled again instead.
  assert.throws(() => apply(s, { op: "dispatch", id: t.id, when: "2030-05-03", crew: ["Jo"] }, "Alex", true, at("2030-05-02")), /Schedule again/);
  apply(s, { ...add, when: "2030-05-03" }, "Alex", true, at("2030-05-02"));
  assert.equal(s.tasks.filter((x) => x.title === "Clean hallway").length, 2);
});

test("a person's day view shows that day's assignments and their completed steps", () => {
  const s = seed(true, "UTC", false);
  const t = s.tasks[0]; // 606 entry casing, Alex
  const at = (d) => new Date(d + "T18:00Z");
  t.when = "2030-06-01";
  apply(s, { op: "step", id: t.id, index: 0, done: true }, "Alex", false, at("2030-06-01"));
  apply(s, { op: "step", id: t.id, index: 1, done: true }, "Alex", false, at("2030-06-02"));
  const d1 = workOn(s, "Alex", "2030-06-01").find((x) => x.task === t);
  assert.deepEqual(d1.ticked, [0]);
  assert.equal(d1.facts.state, "In progress");
  // Not carried to day 2; it shows only because Alex ticked an item that day.
  const d2 = workOn(s, "Alex", "2030-06-02").find((x) => x.task === t);
  assert.equal(d2.assigned, false);
  assert.equal(d2.carried, false);
  assert.deepEqual(d2.ticked, [1]);
  assert.equal(d2.facts.state, "Completed");
  assert.equal(workOn(s, "Alex", "2030-06-03").some((x) => x.task === t), false);
});

test("site cleaning & maintenance appears on every day's log", () => {
  const s = seed(true, "UTC", false);
  const at = (d) => new Date(d + "T18:00Z");
  for (const d of ["2030-07-01", "2030-07-02"])
    assert.match(report(s, d), /\n\n\d+\. Site Cleaning & Maintenance\n- Cleaned saw room\.$/);
  apply(s, { op: "upkeepNote", on: "2030-07-02", text: "Swept floor 6 hallway" }, "Jo", false, at("2030-07-02"));
  assert.match(report(s, "2030-07-02"), /- Cleaned saw room\.\n- Swept floor 6 hallway$/);
  assert.doesNotMatch(report(s, "2030-07-01"), /Swept/);
  assert.throws(() => apply(s, { op: "upkeep", items: [] }, "Jo", false, at("2030-07-02")), /Supervisor/);
  assert.throws(() => apply(s, { op: "upkeepNoteRemove", on: "2030-07-02", index: 0 }, "Sam", false, at("2030-07-02")));
  apply(s, { op: "upkeep", items: ["Cleaned saw room.", "Emptied bins."] }, "Alex", true, at("2030-07-02"));
  assert.match(report(s, "2030-07-01"), /- Cleaned saw room\.\n- Emptied bins\.$/);
});

test("one-day tasks can be renamed, moved, removed; summary lists the day", async () => {
  const { assignedOn } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const at = (d) => new Date(d + "T18:00Z");
  apply(s, { op: "oneDay", floor: "6", section: "A", title: "Clean", when: "2030-08-02", crew: ["Jo"] }, "Alex", true, at("2030-08-01"));
  const t = s.tasks.at(-1);
  apply(s, { op: "oneDayEdit", id: t.id, title: "Clean saw room", when: "2030-08-03", crew: ["Jo", "Sam"] }, "Alex", true, at("2030-08-01"));
  assert.equal(t.title, "Clean saw room");
  assert.equal(t.when, "2030-08-03");
  const sum = assignedOn(s, "2030-08-03", "2030-08-01");
  assert.ok(sum.people.Jo.some((x) => x.task === t) && sum.people.Sam.some((x) => x.task === t));
  assert.throws(() => apply(s, { op: "oneDayEdit", id: t.id, title: "X" }, "Jo", false, at("2030-08-01")), /Supervisor/);
  // After its day, the name can change but the date cannot.
  apply(s, { op: "oneDayEdit", id: t.id, title: "Cleaned saw room" }, "Alex", true, at("2030-08-05"));
  assert.throws(() => apply(s, { op: "oneDayEdit", id: t.id, when: "2030-08-06" }, "Alex", true, at("2030-08-05")), /keep their date/);
  apply(s, { op: "oneDayRemove", id: t.id }, "Alex", true, at("2030-08-05"));
  assert.ok(!s.tasks.includes(t));
});

test("the daily log lists a finished one-day task under its own title", () => {
  const s = seed(true, "UTC", false);
  const at = new Date("2030-09-01T18:00Z");
  apply(s, { op: "oneDay", floor: "6", section: "A", title: "Clean hallway", when: "2030-09-01", crew: ["Jo"] }, "Alex", true, at);
  const t = s.tasks.at(-1);
  apply(s, { op: "step", id: t.id, index: 0, done: true }, "Jo", false, at);
  const log = report(s, "2030-09-01");
  assert.match(log, /\n1\. Clean hallway\n- Level 6 · Section A\n/);
  assert.doesNotMatch(log, /One-day/);
});

test("new categories: unit work by type, metal doors per floor, Hardware renamed", async () => {
  const { unitSteps, floorSteps, upgrade, unitCategories, floorCategories } = await import("../lib/site.mjs");
  assert.ok(!unitCategories.includes("Hardware") && unitCategories.includes("Door hardware") && unitCategories.includes("Bathroom hardware"));
  assert.deepEqual(unitSteps("606", "Pocket doors"), ["Pocket door"]); // A1 has a pocket door
  assert.deepEqual(unitSteps("612", "Pocket doors"), []); // D1 has none
  assert.deepEqual(unitSteps("612", "Entry door closer"), ["Entry door closer"]);
  assert.ok(unitSteps("616", "Bathroom hardware").some((x) => x.endsWith("· Bath 2"))); // D2 has two baths
  assert.ok(!unitSteps("606", "Door hardware").some((x) => /Towel/.test(x)));
  assert.deepEqual(floorSteps("6", "Metal door closer"), ["Closer · Metal door 1", "Closer · Metal door 2", "Closer · Metal door 3"]);
  const s = seed(true, "UTC", false);
  const at = new Date("2030-10-01T18:00Z");
  // Metal doors are assigned per floor; there is no section.
  apply(s, { op: "assignCategory", floor: "5", category: "Metal doors", add: ["Jo"] }, "Alex", true, at);
  const m = s.tasks.find((t) => t.common && t.floor === "5" && t.category === "Metal doors");
  assert.equal(m.unit, "");
  assert.equal(m.steps.length, 3);
  assert.deepEqual(m.crew, ["Jo"]);
  apply(s, { op: "schedule", floor: "5", section: "", category: "Metal doors", start: "2030-10-02", end: "2030-10-03" }, "Alex", true, at);
  assert.ok(s.schedules["5//Metal doors"]);
  assert.throws(() => apply(s, { op: "schedule", floor: "5", section: "A", category: "Metal doors", start: "2030-10-02", end: "2030-10-03" }, "Alex", true, at), /Invalid scope/);
  // Units without pocket doors get no pocket-door task.
  assert.throws(() => apply(s, { op: "assignCategory", floor: "6", section: "A", category: "Pocket doors", add: ["Sam"] }, "Alex", true, at), /Nothing to assign/);
  assert.equal(s.tasks.filter((t) => t.category === "Pocket doors").length, 0);
  // Old "Hardware" data is renamed to "Door hardware".
  const old = { tasks: [{ category: "Hardware" }], schedules: { "6/A/Hardware": { start: "a", end: "b" } }, drafts: [] };
  upgrade(old);
  assert.equal(old.tasks[0].category, "Door hardware");
  assert.ok(old.schedules["6/A/Door hardware"] && !old.schedules["6/A/Hardware"]);
});

test("door installation covers interior swing doors only", async () => {
  const { unitSteps } = await import("../lib/site.mjs");
  // D2 (616): master bed, guest bed, 2 baths, laundry swing; entry/bypass/balcony excluded.
  assert.deepEqual(unitSteps("616", "Door installation"),
    ["Master bedroom door", "Guest bedroom door", "Bathroom door 1", "Bathroom door 2", "Laundry door"]);
  // A1 (606): bath only; pocket and bypass are their own categories.
  assert.deepEqual(unitSteps("606", "Door installation"), ["Bathroom door"]);
  const s = seed(true, "UTC", false);
  apply(s, { op: "assignCategory", floor: "6", section: "D", category: "Door installation", add: ["Jo"] }, "Alex", true, new Date("2030-11-01T18:00Z"));
  assert.ok(s.tasks.some((t) => t.unit === "606" && t.category === "Door installation" && t.title === "Door installation"));
});

test("glass sliding door is its own category, in units 02, 03 and 11", async () => {
  const { unitSteps } = await import("../lib/site.mjs");
  for (const u of ["602", "603", "611"]) assert.deepEqual(unitSteps(u, "Glass sliding door"), ["Glass sliding door"]);
  for (const u of ["605", "606", "604"]) assert.deepEqual(unitSteps(u, "Glass sliding door"), []);
  assert.ok(!unitSteps("602", "Door installation").includes("Glass sliding door"));
  assert.ok(!unitSteps("602", "Door hardware").some((x) => /Glass sliding/.test(x)));
  // Patio doors in 02–05 and 11–16; pocket doors in 01 and 06–10.
  const ends = (f) => Object.keys(unitTypes).filter((e) => f("6" + e).length).sort();
  assert.deepEqual(ends((u) => unitSteps(u, "Door hardware").filter((x) => /Patio door/.test(x))), ["02", "03", "04", "05", "11", "12", "13", "14", "15", "16"]);
  assert.deepEqual(ends((u) => unitSteps(u, "Pocket doors")), ["01", "06", "07", "08", "09", "10"]);
});

test("supervisor assigns and sets status for a whole level, section, category or unit", async () => {
  const { scopeSlots } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  s.tasks = [];
  const at = new Date("2031-01-05T18:00Z");
  const sup = (a) => apply(s, a, "Alex", true, at);
  // Whole level 4: every unit category plus the level's metal doors.
  sup({ op: "assignScope", floor: "4", add: ["Jo"], when: "2031-01-06" });
  const lv4 = s.tasks.filter((t) => (t.unit || "").startsWith("4") || (t.common && t.floor === "4"));
  assert.equal(lv4.length, scopeSlots(s, { floor: "4" }).length);
  assert.ok(lv4.every((t) => t.crew.includes("Jo") && t.when === "2031-01-06"));
  assert.ok(lv4.some((t) => t.common && t.category === "Metal door closer"));
  // Remove Jo from one section only.
  // Removing is for a chosen day; jobs left with nobody and no progress are cleaned up.
  sup({ op: "assignScope", floor: "4", section: "B", remove: ["Jo"], when: "2031-01-06" });
  assert.equal(s.tasks.filter((t) => ["09", "10", "11", "16"].includes((t.unit || "").slice(-2)) && (t.unit || "").startsWith("4")).length, 0);
  // One unit's category.
  sup({ op: "statusScope", floor: "4", section: "A", category: "Baseboard", unit: "412", state: "Completed" });
  assert.equal(status(s.tasks.find((t) => t.unit === "412" && t.category === "Baseboard")), "Completed");
  // A whole section back to automatic.
  sup({ op: "statusScope", floor: "4", section: "A", state: "Blocked", reason: "No power" });
  assert.ok(s.tasks.filter((t) => ["412", "413", "414", "415"].includes(t.unit)).every((t) => status(t) === "Blocked"));
  sup({ op: "statusScope", floor: "4", section: "A", state: null });
  assert.ok(s.tasks.filter((t) => ["412", "413", "414", "415"].includes(t.unit)).every((t) => !t.statusOverride));
  assert.throws(() => apply(s, { op: "statusScope", floor: "4", state: "Completed" }, "Jo", false, at), /Supervisor/);
  assert.throws(() => sup({ op: "statusScope", floor: "4", section: "A", category: "Metal doors", state: "Completed" }), /no section/);
  // Worker ticks a whole checklist, then clears it.
  sup({ op: "assignScope", floor: "3", section: "A", category: "Door casing", unit: "312", add: ["Sam"], when: "2031-01-05" });
  const t = s.tasks.find((x) => x.unit === "312" && x.category === "Door casing");
  apply(s, { op: "allSteps", id: t.id, done: true }, "Sam", false, at);
  assert.ok(t.steps.every((x) => x.done));
  apply(s, { op: "allSteps", id: t.id, done: false }, "Sam", false, at);
  assert.ok(t.steps.every((x) => !x.done));
  assert.throws(() => apply(s, { op: "allSteps", id: t.id, done: true }, "Jo", false, at), /Join this job/);
  // Supervisor can tick one item without being on the crew.
  apply(s, { op: "step", id: t.id, index: 0, done: true }, "Alex", true, at);
  assert.equal(t.steps[0].done, true);
});

test("assigning rules for AI agents list every fixed category", async () => {
  const { agentRulesMarkdown } = await import("../lib/agent-rules.mjs");
  const { categories } = await import("../lib/site.mjs");
  const md = agentRulesMarkdown();
  for (const c of categories) assert.ok(md.includes(c), c);
  assert.match(md, /Nothing carries over/);
});

test("P0-1: a person ticked for a day is on that day's plan, even if already on the job another day", async () => {
  const { assignedOn, crewOn, crewAt } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  s.staff.push("Ivan");
  s.tasks = [];
  const sup = (a, on) => apply(s, a, "Alex", true, new Date(on + "T18:00Z"));
  // Ivan on Door installation · Unit 207 (Level 2 · Section C) for Fri, Dec 4.
  sup({ op: "assignScope", floor: "2", section: "C", category: "Door installation", unit: "207", add: ["Ivan"], when: "2026-12-04" }, "2026-12-04");
  const t = s.tasks.find((x) => x.unit === "207" && x.category === "Door installation");
  // Saturday: the dialog sends Ivan as ticked for Sat, Dec 5 (always, even with no change).
  sup({ op: "assignScope", floor: "2", section: "C", category: "Door installation", unit: "207", add: ["Ivan"], when: "2026-12-05" }, "2026-12-05");
  assert.deepEqual(crewOn(t, "2026-12-05"), ["Ivan"]);
  assert.deepEqual(assignedOn(s, "2026-12-05", "2026-12-05").people.Ivan.map((x) => x.task), [t]);
  assert.equal(workOn(s, "Ivan", "2026-12-05").filter((x) => x.assigned).length, 1);
  // Friday's record is kept as history.
  assert.deepEqual(crewAt(s, t, "2026-12-04"), ["Ivan"]);
  // Saving again with no change writes nothing new and loses nothing.
  sup({ op: "assignScope", floor: "2", section: "C", category: "Door installation", unit: "207", add: ["Ivan"], when: "2026-12-05" }, "2026-12-05");
  assert.deepEqual(crewOn(t, "2026-12-05"), ["Ivan"]);
  // Past days can't be changed.
  assert.throws(() => sup({ op: "assignScope", floor: "2", section: "C", category: "Door installation", unit: "207", add: ["Ivan"], when: "2026-12-04" }, "2026-12-05"), /Past days/);
});

test("P0-4: assign then unassign returns totals to where they were", async () => {
  const { assignedOn } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const at = new Date("2026-12-05T18:00Z");
  const sup = (a) => apply(s, a, "Alex", true, at);
  const before = s.tasks.length;
  sup({ op: "assignScope", floor: "2", section: "C", category: "Window sill", unit: "201", add: ["Sam"], when: "2026-12-05" });
  assert.equal(s.tasks.length, before + 1);
  sup({ op: "assignScope", floor: "2", section: "C", category: "Window sill", unit: "201", remove: ["Sam"], when: "2026-12-05" });
  assert.equal(s.tasks.length, before);
  assert.equal(assignedOn(s, "2026-12-05", "2026-12-05").people.Sam.length, 0);
  // A job with progress is kept when its last person is taken off.
  sup({ op: "assignScope", floor: "2", section: "C", category: "Window sill", unit: "201", add: ["Sam"], when: "2026-12-05" });
  const t = s.tasks.at(-1);
  apply(s, { op: "step", id: t.id, index: 0, done: true }, "Sam", false, at);
  sup({ op: "assignScope", floor: "2", section: "C", category: "Window sill", unit: "201", remove: ["Sam"], when: "2026-12-05" });
  assert.ok(s.tasks.includes(t));
  // Any job record can be removed by the supervisor.
  sup({ op: "taskRemove", id: t.id });
  assert.ok(!s.tasks.includes(t));
});

test("P0-5: ticking with All or a supervisor status still reports the work done that day", () => {
  const s = seed(true, "UTC", false);
  const t = s.tasks[0];
  const on = "2026-12-05";
  t.when = on;
  apply(s, { op: "allSteps", id: t.id, done: true }, "Alex", false, new Date(on + "T18:00Z"));
  const log = report(s, on);
  assert.doesNotMatch(log, /No completed work recorded/);
  assert.match(log, /1\. Door casing\n- Unit 606: fit casing, finish joints\n/);
  assert.match(log, /By person\n- Alex: 1 job · 1 finished · 2 items done today/);
});

test("P1-1: due dates, IDs and notes; duplicates warn only for the same person", async () => {
  const { duplicateWarnings, taskRef, scopeSlots } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const at = new Date("2026-12-05T18:00Z");
  const sup = (a) => apply(s, a, "Alex", true, at);
  sup({ op: "assignScope", floor: "4", section: "C", category: "Baseboard", unit: "408", add: ["Sam"], when: "2026-12-05" });
  const bb = s.tasks.at(-1);
  assert.equal(taskRef(bb), "408-BB");
  sup({ op: "taskMeta", id: bb.id, due: "2026-12-09", note: "Done up to 404" });
  assert.equal(bb.due, "2026-12-09");
  assert.match(report(s, "2026-12-05"), /Due in the next 7 days\n- Baseboard \(Unit 408\) · due Wed, Dec 9 · Sam/);
  // One-day task that repeats Sam's fixed Baseboard 408 work → warning for Sam only.
  const od = { title: "Baseboard 408", floor: "4", section: "C" };
  assert.equal(duplicateWarnings(s, { when: "2026-12-05", people: ["Sam"], oneDay: od }).length, 1);
  assert.equal(duplicateWarnings(s, { when: "2026-12-05", people: ["Jo"], oneDay: od }).length, 0);
  sup({ op: "oneDay", ...od, when: "2026-12-05", crew: ["Sam"], due: "2026-12-09" });
  assert.match(s.tasks.at(-1).ref, /^OD-\d+$/);
  // Assigning the fixed row again to Sam that day now warns about the one-day task.
  const slots = scopeSlots(s, { floor: "4", section: "C", category: "Baseboard", unit: "408" });
  assert.equal(duplicateWarnings(s, { when: "2026-12-05", people: ["Sam"], slots }).length, 1);
  assert.equal(duplicateWarnings(s, { when: "2026-12-05", people: ["Jo"], slots }).length, 0);
  // Same one-day task twice for the same person warns; a fixed category name is refused.
  assert.equal(duplicateWarnings(s, { when: "2026-12-05", people: ["Sam"], oneDay: { title: "baseboard  408", floor: "4", section: "C" } }).length, 2);
  assert.throws(() => sup({ op: "oneDay", title: "Window sills", floor: "4", section: "C", when: "2026-12-05", crew: ["Sam"] }), /fixed category/);
  assert.throws(() => sup({ op: "oneDay", title: "Clean", floor: "4", section: "C", when: "2026-12-04", crew: ["Sam"] }), /Past dates/);
});

test("existing jobs convert to per-day records, keeping past days from history", async () => {
  const { upgrade, crewAt, crewOn } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const t = s.tasks[0];
  t.when = "2026-12-04"; t.crew = ["Alex"];
  // Friday's crew was Alex; on Saturday it was changed to Jo (old single-date model).
  apply(s, { op: "supervisorStatus", id: t.id, state: "Assigned" }, "Alex", true, new Date("2026-12-04T18:00Z"));
  s.reportHistory[t.id]["2026-12-05"] = { when: "2026-12-04", crew: ["Alex"], state: "Assigned", override: true, checked: [false, false] };
  t.when = "2026-12-05"; t.crew = ["Jo"];
  upgrade(s);
  assert.deepEqual(t.days, { "2026-12-04": ["Alex"], "2026-12-05": ["Jo"] });
  assert.deepEqual(crewAt(s, t, "2026-12-04"), ["Alex"]);
  assert.deepEqual(crewOn(t, "2026-12-05"), ["Jo"]);
  const again = structuredClone(t.days);
  upgrade(s);
  assert.deepEqual(t.days, again); // safe to run on every read
});

test("a completed job can be reopened for a fix and finished again", async () => {
  const { crewOn } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const sup = (a, on = "2026-12-05") => apply(s, a, "Alex", true, new Date(on + "T18:00Z"));
  sup({ op: "assignScope", floor: "6", section: "D", category: "Window sill", unit: "606", add: ["Sam"], when: "2026-12-05" });
  const t = s.tasks.find((x) => x.unit === "606" && x.category === "Window sill");
  apply(s, { op: "allSteps", id: t.id, done: true }, "Sam", false, new Date("2026-12-05T18:00Z"));
  assert.equal(status(t), "Completed");
  // Assigning a completed job again without reopening leaves it Completed.
  sup({ op: "assignScope", floor: "6", section: "D", category: "Window sill", unit: "606", add: ["Jo"], when: "2026-12-06" }, "2026-12-06");
  assert.equal(status(t), "Completed");
  // Reopen while assigning: becomes In progress with the fix note, ticks kept.
  sup({ op: "assignScope", floor: "6", section: "D", category: "Window sill", unit: "606", add: ["Jo"], when: "2026-12-07", rework: "Re-caulk sill 2" }, "2026-12-07");
  assert.equal(status(t), "In progress");
  assert.equal(t.rework.note, "Re-caulk sill 2");
  assert.ok(t.steps.every((x) => x.done));
  assert.deepEqual(crewOn(t, "2026-12-07"), ["Jo"]);
  // Saturday's report still shows it completed that day.
  assert.match(report(s, "2026-12-05"), /1\. Window sill/);
  // Jo finishes the fix; it is Completed again and reported on that day.
  apply(s, { op: "fixDone", id: t.id }, "Jo", false, new Date("2026-12-07T18:00Z"));
  assert.equal(status(t), "Completed");
  assert.equal(t.fixed.doneBy, "Jo");
  assert.match(report(s, "2026-12-07"), /1\. Window sill/);
  // Reopen from the menu (no assigning); a note is required.
  assert.throws(() => sup({ op: "rework", id: t.id, note: " " }, "2026-12-08"), /needs fixing/);
  sup({ op: "rework", id: t.id, note: "Touch up paint" }, "2026-12-08");
  assert.equal(status(t), "In progress");
  const outsider = s.staff.find((n) => !["Sam", "Jo", "Alex"].includes(n));
  if (outsider) assert.throws(() => apply(s, { op: "fixDone", id: t.id }, outsider, false, new Date("2026-12-08T18:00Z")), /Join this job/);
  // A note can be saved on its own without losing the due date.
  sup({ op: "taskMeta", id: t.id, due: "2026-12-10" }, "2026-12-08");
  sup({ op: "taskMeta", id: t.id, note: "Use white caulk" }, "2026-12-08");
  assert.equal(t.due, "2026-12-10");
  assert.equal(t.note, "Use white caulk");
  // Notes from the supervisor and from people on the job.
  sup({ op: "addNote", id: t.id, text: "Bring the white caulk" }, "2026-12-08");
  apply(s, { op: "addNote", id: t.id, text: "Sill 2 cracked, needs new piece" }, "Jo", false, new Date("2026-12-08T18:00Z"));
  // Both reopens above also left their fix as notes, so whoever works on it sees them.
  assert.deepEqual(t.notes.map((n) => n.text), ["Fix: Re-caulk sill 2", "Fix: Touch up paint", "Bring the white caulk", "Sill 2 cracked, needs new piece"]);
  assert.throws(() => apply(s, { op: "noteRemove", id: t.id, index: 2 }, "Jo", false, new Date("2026-12-08T18:00Z")), /Only the person/);
  apply(s, { op: "noteRemove", id: t.id, index: 3 }, "Jo", false, new Date("2026-12-08T18:00Z"));
  assert.equal(t.notes.length, 3);
  if (outsider) assert.throws(() => apply(s, { op: "addNote", id: t.id, text: "x" }, outsider, false, new Date("2026-12-08T18:00Z")), /Join this job/);
  // A supervisor can note a unit that has no job record yet.
  sup({ op: "addNote", floor: "6", section: "D", category: "Baseboard", unit: "605", text: "Not ready: drywall repair" }, "2026-12-08");
  assert.equal(s.tasks.find((x) => x.unit === "605" && x.category === "Baseboard").notes[0].text, "Not ready: drywall repair");
});

test("notes stay with the job across days, and a copied one-day task keeps them", () => {
  const s = seed(true, "UTC", false);
  const sup = (a, on) => apply(s, a, "Alex", true, new Date(on + "T18:00Z"));
  sup({ op: "assignScope", floor: "6", section: "D", category: "Baseboard", unit: "606", add: ["Sam"], when: "2026-12-05" }, "2026-12-05");
  const t = s.tasks.at(-1);
  apply(s, { op: "addNote", id: t.id, text: "Living room wall not straight" }, "Sam", false, new Date("2026-12-05T18:00Z"));
  // Next day someone else is put on the same job: the note is still there for them.
  sup({ op: "assignScope", floor: "6", section: "D", category: "Baseboard", unit: "606", add: ["Jo"], when: "2026-12-06" }, "2026-12-06");
  assert.equal(s.tasks.at(-1), t);
  assert.equal(t.notes[0].text, "Living room wall not straight");
  sup({ op: "oneDay", title: "Clean saw room", floor: "6", section: "A", when: "2026-12-06", crew: ["Jo"], note: "Dust bags in the van" }, "2026-12-06");
  const od = s.tasks.at(-1);
  sup({ op: "oneDay", title: "Clean saw room", floor: "6", section: "A", when: "2026-12-07", crew: ["Sam"], copyOf: od.id }, "2026-12-06");
  assert.deepEqual(s.tasks.at(-1).notes.map((n) => n.text), ["Dust bags in the van"]);
});

test("the AI agent guide covers every trade, level and page", async () => {
  const { agentGuideMarkdown } = await import("../lib/agent-guide.mjs");
  const { categories, floors } = await import("../lib/site.mjs");
  const md = agentGuideMarkdown();
  for (const c of categories) assert.ok(md.includes(c), c);
  assert.ok(md.includes("Levels: " + floors.join(", ")));
  for (const page of ["My jobs for today", "Site status", "Materials and room type", "Who is doing what today", "Send today's report", "Supervisor controls"])
    assert.ok(md.includes(page), page);
  for (const feature of ["Reopen for fix", "Fix done", "notes icon", "Copy to another date", "Already assigned", "Expand all", "Due date"])
    assert.ok(md.includes(feature), feature);
});

test("Chinese translation of screen text; report and typed text stay", async () => {
  const { tr, trPadded, pickLang } = await import("../lib/i18n.mjs");
  assert.equal(tr("Door casing"), "门套");
  assert.equal(tr("Sat, Dec 5"), "12月5日 周六");
  assert.equal(tr("Level 6 · Section A · Door casing"), "6 层 · A 区 · 门套");
  assert.equal(tr("3 of 4 items"), "4 项中完成 3 项");
  assert.equal(tr("17 jobs for Ricky today"), "Ricky 今天有 17 项工作");
  assert.equal(tr("Sill 2"), "窗台板 2");
  assert.equal(tr("Privacy lock · Bathroom door"), "隐私锁 · 浴室门");
  assert.equal(tr("Clean saw room"), null); // what people typed stays
  assert.equal(trPadded(" Today "), " 今天 ");
  assert.equal(pickLang("", ["zh-CN", "en"]), "zh");
  assert.equal(pickLang("", ["zh-Hans-CA"]), "zh");
  assert.equal(pickLang("", ["en-CA", "zh-CN"]), "en");
  assert.equal(pickLang("en", ["zh-CN"]), "en");
});

test("photos and PDFs can be attached to notes and to a fix", () => {
  const s = seed(true, "UTC", false);
  const sup = (a, on = "2026-12-05") => apply(s, a, "Alex", true, new Date(on + "T18:00Z"));
  sup({ op: "assignScope", floor: "6", section: "D", category: "Window sill", unit: "606", add: ["Sam"], when: "2026-12-05" });
  const t = s.tasks.at(-1);
  const pdf = { path: "doc-12345678-1234-1234-1234-123456789abc.pdf", name: "Deficiency list L6.pdf" };
  // A file on its own is fine; a bad path is refused.
  sup({ op: "addNote", id: t.id, file: pdf });
  assert.deepEqual(t.notes[0].file, pdf);
  assert.equal(t.notes[0].sup, true);
  assert.throws(() => sup({ op: "addNote", id: t.id, file: { path: "../secret.pdf" } }), /Invalid file/);
  assert.throws(() => sup({ op: "addNote", id: t.id }), /Write a note or attach/);
  // Workers on the job can attach a photo too.
  apply(s, { op: "addNote", id: t.id, text: "Crack here", file: { path: "doc-12345678-1234-1234-1234-123456789abd.jpg", name: "IMG_1.jpg" } }, "Sam", false, new Date("2026-12-05T18:00Z"));
  assert.equal(t.notes[1].file.name, "IMG_1.jpg");
  // Reopen for fix with the deficiency PDF: shows in the notes.
  apply(s, { op: "allSteps", id: t.id, done: true }, "Sam", false, new Date("2026-12-05T18:00Z"));
  sup({ op: "rework", id: t.id, note: "Items 3-5 on the list", file: pdf }, "2026-12-06");
  assert.equal(t.rework.note, "Items 3-5 on the list");
  assert.deepEqual(t.notes.at(-1), { text: "Fix: Items 3-5 on the list", by: "Alex", on: "2026-12-06", sup: true, file: pdf });
});

test("fixes are counted, and the overview lists every job on the site", async () => {
  const { siteJobs, scopeSlots, floors } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const sup = (a, on) => apply(s, a, "Alex", true, new Date(on + "T18:00Z"));
  sup({ op: "assignScope", floor: "6", section: "D", category: "Window sill", unit: "606", add: ["Sam"], when: "2026-12-05" }, "2026-12-05");
  const t = s.tasks.at(-1);
  apply(s, { op: "allSteps", id: t.id, done: true }, "Sam", false, new Date("2026-12-05T18:00Z"));
  for (const [i, on] of ["2026-12-06", "2026-12-07"].entries()) {
    sup({ op: "rework", id: t.id, note: "Fix " + (i + 1) }, on);
    apply(s, { op: "fixDone", id: t.id }, "Sam", false, new Date(on + "T18:00Z"));
  }
  assert.equal(t.fixes.length, 2);
  const all = siteJobs(s, "2026-12-07");
  const slots = floors.reduce((n, f) => n + scopeSlots(s, { floor: f }).length, 0);
  assert.equal(all.filter((x) => x.slot).length, slots);
  const row = all.find((x) => x.t === t);
  assert.equal(row.state, "Completed");
  assert.equal(row.fixes, 2);
  sup({ op: "rework", id: t.id, note: "Fix 3" }, "2026-12-08");
  assert.equal(siteJobs(s, "2026-12-08").find((x) => x.t === t).state, "Fix needed");
});

test("Done then Undo puts the ticks back as they were", () => {
  const s = seed(true, "UTC", false);
  const t = s.tasks[0];
  const at = new Date("2026-12-05T18:00Z");
  apply(s, { op: "step", id: t.id, index: 0, done: true }, "Alex", false, at);
  const before = t.steps.map((x) => x.done);
  apply(s, { op: "allSteps", id: t.id, done: true }, "Alex", false, at);
  assert.ok(t.steps.every((x) => x.done));
  apply(s, { op: "setSteps", id: t.id, done: before }, "Alex", false, at);
  assert.deepEqual(t.steps.map((x) => x.done), before);
  assert.throws(() => apply(s, { op: "setSteps", id: t.id, done: [true] }, "Alex", false, at), /Join this job/);
});

test("a problem on one item, and notes can be edited", async () => {
  const { itemProblems, siteJobs } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const at = new Date("2026-12-05T18:00Z");
  const t = s.tasks[0]; // Entry casing, Alex
  t.when = "2026-12-05";
  apply(s, { op: "itemProblem", id: t.id, index: 1, note: "Area not ready: drywall" }, "Alex", false, at);
  assert.equal(itemProblems(t).length, 1);
  assert.equal(status(t), "Assigned"); // the rest of the job can still go ahead
  apply(s, { op: "step", id: t.id, index: 0, done: true }, "Alex", false, at);
  assert.match(report(s, "2026-12-05"), /Blocked\n- Entry casing \(Unit 606\) — Finish joints: Area not ready: drywall · Alex/);
  assert.throws(() => apply(s, { op: "itemProblem", id: t.id, index: 1, note: " " }, "Alex", false, at), /what the problem is/);
  // Ticking the item done clears its problem.
  apply(s, { op: "step", id: t.id, index: 1, done: true }, "Alex", false, at);
  assert.equal(itemProblems(t).length, 0);
  apply(s, { op: "itemProblem", id: t.id, index: 1, note: "Damaged" }, "Alex", false, at);
  apply(s, { op: "itemClear", id: t.id, index: 1 }, "Alex", false, at);
  assert.equal(itemProblems(t).length, 0);
  // Notes: edit own, supervisor edits any, others can't.
  apply(s, { op: "addNote", id: t.id, text: "frist note" }, "Alex", false, at);
  apply(s, { op: "noteEdit", id: t.id, index: 0, text: "first note" }, "Alex", false, at);
  assert.equal(t.notes[0].text, "first note");
  assert.throws(() => apply(s, { op: "noteEdit", id: t.id, index: 0, text: "x" }, "Jo", false, at), /Only the person/);
  apply(s, { op: "noteEdit", id: t.id, index: 0, text: "checked by supervisor" }, "Sam", true, at);
  assert.equal(t.notes[0].text, "checked by supervisor");
});

test("floor plan has every unit, labelled number + section", async () => {
  const { unitInfo, planUnits } = await import("../lib/floorplan.mjs");
  const units = planUnits(6);
  assert.equal(units.length, 16);
  assert.ok(units.some((u) => u.label === "615A"));
  assert.ok(units.every((u) => /^6\d\d[A-D]$/.test(u.label)));
  assert.deepEqual(unitInfo("615"), { floor: 6, ending: "15", section: "A", label: "615A" });
  assert.equal(unitInfo("304").label, "304D");
  assert.equal(unitInfo("617"), null);
  assert.equal(unitInfo(""), null);
  // No two units overlap.
  for (const a of units) for (const b of units) {
    if (a === b) continue;
    const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
    assert.ok(apart, a.label + " overlaps " + b.label);
  }
});

test("map shows the whole section when a job has no unit", async () => {
  const { mapTarget } = await import("../lib/floorplan.mjs");
  assert.deepEqual(mapTarget({ unit: "615" }).endings, ["15"]);
  const sec = mapTarget({ oneDay: true, floor: "6", section: "A" });
  assert.deepEqual(sec.endings, ["12", "13", "14", "15"]);
  assert.equal(sec.sub, "Level 6 · 612A, 613A, 614A, 615A");
  assert.equal(mapTarget({ oneDay: true, floor: "6", section: "" }), null);
  assert.equal(mapTarget({ common: true, floor: "6" }), null);
});

test("report credits whoever finished a job, even if it was assigned on an earlier day", () => {
  const s = seed(true, "UTC", false);
  const t = s.tasks.find((x) => x.unit);
  const at = (d) => new Date(d + "T18:00Z");
  apply(s, { op: "dispatch", id: t.id, when: "2030-06-01", crew: ["Jo"] }, "Alex", true, at("2030-06-01"));
  t.steps.forEach((_, i) => apply(s, { op: "step", id: t.id, index: i, done: true }, "Jo", false, at("2030-06-02")));
  const log = report(s, "2030-06-02");
  assert.match(log, /On-site personnel: Jo\n/);
  assert.match(log, /- Unit 606: [^\n]+\n/);
  assert.match(log, /By person\n- Jo: 1 job · 1 finished · 2 items done today/);
});

test("report splits into work done (with cleaning) and follow-up, with no Planned for", async () => {
  const { reportParts } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const [multi, single] = s.tasks;
  const at = new Date("2030-06-02T12:00Z");
  apply(s, { op: "dispatch", id: multi.id, when: "2030-06-02", crew: ["Jo"] }, "Alex", true, at);
  apply(s, { op: "dispatch", id: single.id, when: "2030-06-03", crew: ["Jo"] }, "Alex", true, at);
  apply(s, { op: "step", id: multi.id, index: 0, done: true }, "Jo", false, at);
  const { done, followUp } = reportParts(s, "2030-06-02");
  assert.match(done, /^Daily Site Progress Report\n/);
  assert.match(done, /fit casing/);
  assert.match(done, /\d\. Site Cleaning & Maintenance\n- Cleaned saw room\.$/);
  assert.doesNotMatch(done, /Not finished|Blocked|By person|Planned/);
  // Names appear only under On-site personnel, not on the work lines.
  assert.equal(done.split("\n").filter((l) => l.startsWith("- ") && /· Jo/.test(l)).length, 0);
  assert.match(followUp, /^Follow-up · Sun, Jun 2\n\n1\. Not finished\n- .+1 of 2 items · Jo/);
  assert.match(followUp, /\d\. By person\n- Jo: 1 job · 0 finished · 1 item done today/);
  assert.doesNotMatch(followUp + done, /Planned for/);
});

test("due dates are set per section and apply to every job in it", async () => {
  const { dueOf, reportParts } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const at = new Date("2030-06-02T12:00Z");
  const t = s.tasks.find((x) => x.unit);
  const fl = String(t.unit)[0], sec = section(t.unit);
  assert.throws(() => apply(s, { op: "sectionDue", floor: fl, section: sec, due: "2030-06-05" }, "Jo", false, at));
  apply(s, { op: "sectionDue", floor: fl, section: sec, due: "2030-06-05" }, "Alex", true, at);
  assert.equal(dueOf(s, t), "2030-06-05");
  const other = s.tasks.find((x) => x.unit && section(x.unit) !== sec);
  if (other) assert.equal(dueOf(s, other), "");
  assert.match(reportParts(s, "2030-06-02").followUp, new RegExp("- Level " + fl + " · Section " + sec + " · due Wed, Jun 5 · \\d+ jobs? not done"));
  apply(s, { op: "sectionDue", floor: fl, section: sec, due: "" }, "Alex", true, at);
  assert.equal(dueOf(s, t), "");
});

test("overview schedule lines are short and join sections", async () => {
  const { scheduleLines } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  s.schedules = {
    "6/A/Door casing": { start: "2030-06-01", end: "2030-06-04" },
    "6/B/Door casing": { start: "2030-06-01", end: "2030-06-04" },
    "5/C/Baseboard": { start: "2030-06-01", end: "2030-06-07" },
    "4/D/Baseboard": { start: "2030-06-01", end: "2030-06-20" },
  };
  const out = scheduleLines(s, "2030-06-06");
  assert.deepEqual(out.overdue, ["6/A/B/Door casing - Jun 4"]);
  assert.deepEqual(out.soon, ["5/C/Baseboard - Jun 7"]);
  assert.equal(out.all.length, 3);
  assert.match(out.all.at(-1), /^4\/D\/Baseboard - Jun 20/);
});

test("a job marked done by mistake, reassigned and finished again shows in that day's report", async () => {
  const { reportParts } = await import("../lib/site.mjs");
  const at = (d) => new Date(d + "T18:00Z");
  // Unit job: marked done yesterday, redone today (cleared, then All done).
  let s = seed(true, "UTC", false);
  const t = s.tasks.find((x) => x.unit);
  apply(s, { op: "dispatch", id: t.id, when: "2030-06-01", crew: ["Jo"] }, "Alex", true, at("2030-06-01"));
  apply(s, { op: "allSteps", id: t.id, done: true }, "Jo", false, at("2030-06-01"));
  apply(s, { op: "dispatch", id: t.id, when: "2030-06-02", crew: ["Sam"] }, "Alex", true, at("2030-06-02"));
  apply(s, { op: "allSteps", id: t.id, done: false }, "Sam", false, at("2030-06-02"));
  apply(s, { op: "allSteps", id: t.id, done: true }, "Sam", false, at("2030-06-02"));
  let r = reportParts(s, "2030-06-02");
  assert.match(r.done, /On-site personnel: Sam\n/);
  assert.match(r.done, /- Unit 606: /);
  assert.match(r.followUp, /- Sam: 1 job · 1 finished/);
  // One-day task: supervisor set it back to Assigned, worker finished it.
  s = seed(true, "UTC", false);
  apply(s, { op: "oneDay", floor: "6", section: "A", title: "Laundry door fix", when: "2030-06-01", crew: ["Sam"] }, "Alex", true, at("2030-06-01"));
  const od = s.tasks.at(-1);
  apply(s, { op: "supervisorStatus", id: od.id, state: "Completed" }, "Alex", true, at("2030-06-01"));
  apply(s, { op: "supervisorStatus", id: od.id, state: null }, "Alex", true, at("2030-06-02"));
  apply(s, { op: "allSteps", id: od.id, done: true }, "Sam", false, at("2030-06-02"));
  r = reportParts(s, "2030-06-02");
  assert.match(r.done, /Laundry door fix\n- Level 6 · Section A/);
  // Re-ticking an already-done job without undoing it is not counted again.
  s = seed(true, "UTC", false);
  const u = s.tasks.find((x) => x.unit);
  apply(s, { op: "dispatch", id: u.id, when: "2030-06-01", crew: ["Jo"] }, "Alex", true, at("2030-06-01"));
  apply(s, { op: "allSteps", id: u.id, done: true }, "Jo", false, at("2030-06-01"));
  apply(s, { op: "allSteps", id: u.id, done: true }, "Jo", false, at("2030-06-02"));
  assert.match(reportParts(s, "2030-06-02").done, /No completed work recorded/);
});

test("changing a room type updates the checklist of unfinished jobs, keeping ticks", () => {
  const s = seed(true, "UTC", false);
  const at = new Date("2030-06-02T12:00Z");
  const t = s.tasks.find((x) => x.unit && x.category === "Door casing");
  const type = unitType(t.unit);
  // A checklist made from the room type (hand-made ones are left alone).
  t.steps = unitSteps(t.unit, "Door casing", specsOf(s)).map((label) => ({ label, done: false }));
  apply(s, { op: "dispatch", id: t.id, when: "2030-06-02", crew: ["Jo"] }, "Alex", true, at);
  apply(s, { op: "step", id: t.id, index: 0, done: true }, "Jo", false, at);
  const first = t.steps[0].label;
  const sp = specsOf(s)[type];
  apply(s, { op: "spec", type, doors: { ...sp.doors, laundry: (sp.doors.laundry || 0) + 1 }, sills: sp.sills, baths: sp.baths }, "Alex", true, at);
  assert.ok(t.steps.some((x) => /Laundry door/.test(x.label)));
  assert.equal(t.steps.find((x) => x.label === first).done, true);
  // Hand-made checklists are not touched.
  const other = s.tasks.find((x) => x.unit && x !== t && unitType(x.unit) === type && x.category === "Door casing");
  if (other) assert.ok(!other.steps.some((x) => /Laundry door/.test(x.label)) || other.steps.length > 2);
});

test("unfinished jobs pick up room type changes on load, keeping ticks; bathrooms use privacy locks", async () => {
  const { upgrade } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const mk = (category, labels, done = []) => {
    const t = { id: "x" + category, unit: "204", kind: "Install", category, title: category, when: "2030-06-01", crew: [], days: {},
      steps: labels.map((label, i) => ({ label, done: done.includes(i) })) };
    s.tasks.push(t);
    return t;
  };
  // Made before 204 (F2 Adapt.) had 3 bedrooms and before items showed "×2".
  const hw = mk("Door hardware", ["Entry lock · Entry door", "Privacy lock · Master bedroom door", "Passage lock · Guest bedroom door",
    "Passage lock · Bathroom door", "Dummy handle + Laundry lock plate · Laundry door", "Bypass handle set · Bypass closet door",
    "Deadbolt + Passage lock · Balcony swing door"], [0, 2]);
  const inst = mk("Door installation", ["Master bedroom door", "Guest bedroom door", "Bathroom door 1", "Bathroom door 2", "Laundry door"], [1]);
  const hand = mk("Door casing", ["Fit casing", "Finish joints"]);
  upgrade(s);
  assert.deepEqual(hw.steps.map((x) => x.label), unitSteps("204", "Door hardware", specsOf(s)));
  assert.ok(hw.steps.find((x) => x.label === "Passage lock · Guest bedroom door 1").done);
  assert.ok(!hw.steps.find((x) => x.label === "Passage lock · Guest bedroom door 2").done);
  assert.ok(hw.steps.find((x) => x.label === "Privacy lock · Bathroom door 2"));
  // An older "×2" item becomes one item per door, keeping its tick.
  const old = mk("Door casing", unitSteps("204", "Door casing", specsOf(s)).flatMap((x) => (/ [12]$/.test(x) ? (/ 1$/.test(x) ? [x.replace(/ 1$/, " ×2")] : []) : [x])), [3]);
  upgrade(s);
  assert.deepEqual(old.steps.map((x) => x.label), unitSteps("204", "Door casing", specsOf(s)));
  assert.ok(old.steps.find((x) => x.label === "Bathroom door 1").done && old.steps.find((x) => x.label === "Bathroom door 2").done);
  assert.deepEqual(inst.steps.map((x) => x.label), ["Master bedroom door", "Guest bedroom door 1", "Guest bedroom door 2", "Bathroom door 1", "Bathroom door 2", "Double swing door (laundry)"]);
  assert.equal(inst.steps[1].done, true);
  assert.equal(inst.steps[2].done, false);
  assert.deepEqual(hand.steps.map((x) => x.label), ["Fit casing", "Finish joints"]);
});

test("door changes reach unfinished jobs: 602 gains a glass sliding door, 605 loses it, names update", async () => {
  const { upgrade } = await import("../lib/site.mjs");
  const s = seed(true, "UTC", false);
  const mk = (unit, category, labels, done = []) => {
    const t = { id: unit + category, unit, kind: "Install", category, title: category, when: "2030-06-01", crew: [], days: {},
      steps: labels.map((label, i) => ({ label, done: done.includes(i) })) };
    s.tasks.push(t);
    return t;
  };
  const c602 = mk("602", "Door casing", ["Entry door", "Master bedroom door", "Bathroom door", "Laundry door", "Bypass closet door", "Balcony swing door"], [0]);
  const c605 = mk("605", "Door casing", ["Entry door", "Master bedroom door", "Den glass door", "Bathroom door", "Laundry door", "Bypass closet door", "Balcony swing door"]);
  const g605 = mk("605", "Den glass door", ["Den glass door"]);
  upgrade(s);
  assert.ok(c602.steps.some((x) => x.label === "Glass sliding door"));
  assert.ok(c602.steps.some((x) => x.label === "Patio door"));
  assert.equal(c602.steps[0].done, true);
  assert.ok(!c605.steps.some((x) => /Glass sliding|Den glass/.test(x.label)));
  assert.equal(g605.category, "Glass sliding door");
  assert.equal(g605.title, "Glass sliding door");
});

test("room types checked against the Level 6 plan", async () => {
  const { unitSteps, takeoff } = await import("../lib/site.mjs");
  assert.deepEqual(unitSteps("605", "Door installation"), ["Master bedroom door", "Guest bedroom door", "Den door", "Bathroom door", "Laundry door"]);
  assert.ok(unitSteps("605", "Door hardware").includes("Passage lock · Den door"));
  assert.deepEqual(unitSteps("605", "Glass sliding door"), []);
  assert.equal(unitSteps("615", "Door installation").filter((x) => /bedroom/.test(x)).length, 3);
  for (const u of ["612", "604"]) assert.ok(unitSteps(u, "Door installation").includes("Double swing door (laundry)"));
  assert.ok(unitSteps("602", "Window sill").includes("Patio door sill"));
  assert.ok(!unitSteps("606", "Window sill").includes("Patio door sill"));
  assert.equal(takeoff(null, ["602"]).sills, 4);
});

test("report work lines are one short summary per job", async () => {
  const { shortItems } = await import("../lib/site.mjs");
  assert.equal(shortItems(unitSteps("604", "Door hardware")), "entry, bedroom ×3, bathroom ×2, laundry, bypass ×2, patio");
  assert.equal(shortItems(unitSteps("604", "Bathroom hardware")), "towel bar ×2, towel ring ×2, toilet paper holder ×2, robe hook ×2");
  assert.equal(shortItems(unitSteps("602", "Window sill")), "sill ×3, patio sill");
  assert.equal(shortItems(["Privacy lock · Bathroom door 1", "Privacy lock · Bathroom door 2", "Bypass handle set · Bypass closet door 1"]), "bathroom ×2, bypass");
});
