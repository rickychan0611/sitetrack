import test from "node:test";
import assert from "node:assert/strict";
import { seed, apply, section, layouts, report, day } from "../lib/site.mjs";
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
test("date boundaries, separate extras and blocked work", () => {
  assert.equal(
    day(new Date("2026-12-04T03:00Z"), "America/Toronto"),
    "2026-12-03",
  );
  const s = seed(true, "UTC", false),
    t = s.tasks[0];
  apply(s, { op: "block", id: t.id, note: "Missing stock" }, "Alex", false);
  apply(
    s,
    {
      op: "extra",
      category: "Cleaning",
      unit: "609",
      location: "Entry",
      title: "Sweep",
    },
    "Jo",
    false,
  );
  assert.match(report(s), /Blocked.*Missing stock/);
  assert.match(report(s), /Section B \/ Extra/);
  assert.equal(s.tasks.filter((t) => t.kind === "Install").length, 4);
});
