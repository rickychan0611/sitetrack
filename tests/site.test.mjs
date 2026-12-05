import test from "node:test";
import assert from "node:assert/strict";
import { seed, apply, section, layouts, report, day, status, carried, taskStatuses, workOn } from "../lib/site.mjs";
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
  assert.doesNotMatch(report(s), /Missing stock/);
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
    assert.equal(report(s).includes("- Entry casing"), state === "Completed");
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
  assert.match(partial, /On-site personnel: Alex, Jo\n/);
  assert.match(partial, /Entry casing — Fit casing/);
  assert.match(partial, /Window sill \(Unit 608\)/);
  assert.doesNotMatch(partial, /Sam|Bypass handle|Baseboard|Finish joints/);
  assert.doesNotMatch(partial.split("\n").slice(4).join("\n"), /Alex|Jo/);
  set(multi, "step", { index: 1, done: true });
  assert.equal(report(s, today).match(/- Entry casing/g).length, 1);
  assert.doesNotMatch(report(s, today), /Fit casing|Finish joints/);
  set(open, "supervisorStatus", { state: "Unassigned" });
  set(multi, "block", { note: "Inspection" });
  assert.match(report(s, today), /No completed work recorded/);
  assert.match(report(s, yesterday), /Baseboard \(Unit 609\)/);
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
  assert.match(closed, /- Entry casing \(Unit 606\)/);
  edit("step", {index: 1, done: false}, "2030-03-11T07:01Z");
  edit("dispatch", {when: "2030-03-11", crew: ["Sam"]}, "2030-03-11T07:02Z");
  assert.equal(report(s, "2030-03-10"), closed);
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

test("den glass door is its own category", async () => {
  const { unitSteps } = await import("../lib/site.mjs");
  assert.deepEqual(unitSteps("605", "Den glass door"), ["Den glass door"]); // E1 has a den
  assert.deepEqual(unitSteps("606", "Den glass door"), []);
  assert.ok(!unitSteps("605", "Door installation").includes("Den glass door"));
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
  sup({ op: "assignScope", floor: "4", section: "B", remove: ["Jo"] });
  assert.ok(s.tasks.filter((t) => ["09", "10", "11", "16"].includes((t.unit || "").slice(-2)) && t.unit.startsWith("4")).every((t) => !t.crew.includes("Jo")));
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
  const t = s.tasks.find((x) => x.unit === "409" && x.category === "Door casing");
  t.crew = ["Sam"];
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
