export const sections = {
  A: ["12", "13", "14", "15"],
  B: ["09", "10", "11", "16"],
  C: ["01", "02", "07", "08"],
  D: ["03", "04", "05", "06"],
};
export const layouts = { 606: "A1", 607: "A1", 608: "A1", 609: "A1" };
export const categories = [
  "Door casing",
  "Window sill",
  "Baseboard",
  "Hardware",
];
export const section = (u) =>
  Object.keys(sections).find((k) => sections[k].includes(u.slice(-2)));
export const floor = (u) => u.slice(0, -2);
export function day(time = new Date(), tz = "UTC") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(time);
}
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function str(x, max = 160) {
  check(
    typeof x === "string" && x.trim() && x.trim().length <= max,
    "Enter a shorter, non-empty value",
  );
  return x.trim();
}
function date(x) {
  check(
    /^\d{4}-\d\d-\d\d$/.test(x) &&
      new Date(x + "T12:00Z").toISOString().startsWith(x),
    "Choose a valid date",
  );
  return x;
}
function unit(x) {
  check(
    /^\d{3,5}$/.test(x) && section(x),
    "Use a unit with a configured suffix 01–16",
  );
  return x;
}
function task(unit, kind, category, title, steps, when, crew = []) {
  return {
    id: crypto.randomUUID(),
    unit,
    kind,
    category,
    title,
    steps: steps.map((label) => ({ label, done: false })),
    when,
    crew,
    location: "",
    block: null,
  };
}
export const status = (t) =>
  t.block
    ? "Blocked"
    : t.steps.every((x) => x.done)
      ? "Completed"
      : t.steps.some((x) => x.done)
        ? "In progress"
        : t.crew.length
          ? "Assigned"
          : "Unassigned";
export function seed(demo = true, tz = "UTC") {
  const when = day(new Date(), tz);
  return {
    name: demo ? "Ravenna" : "Finishing project",
    tz,
    deadline: "",
    staff: demo ? ["Alex", "Jo", "Sam"] : ["Supervisor"],
    schedules: {},
    drafts: [],
    events: [],
    tasks: demo
      ? [
          task(
            "606",
            "Install",
            "Door casing",
            "Entry casing",
            ["Fit casing", "Finish joints"],
            when,
            ["Alex"],
          ),
          task(
            "607",
            "Install",
            "Hardware",
            "Bypass handle",
            ["Fit handle"],
            when,
            ["Jo"],
          ),
          task(
            "608",
            "Install",
            "Window sill",
            "Window sill",
            ["Fit sill"],
            when,
          ),
          task(
            "609",
            "Install",
            "Baseboard",
            "Baseboard",
            ["Fit baseboard"],
            when,
          ),
        ]
      : [],
  };
}
export function apply(s, a, actor, admin, now = new Date()) {
  check(s.staff.includes(actor), "Choose your name");
  const today = day(now, s.tz),
    t = s.tasks.find((x) => x.id === a.id);
  const privileged = [
    "staff",
    "schedule",
    "dispatch",
    "draft",
    "publish",
    "project",
  ];
  if (privileged.includes(a.op)) check(admin, "Supervisor access required");
  let id = t?.id,
    detail = "";
  switch (a.op) {
    case "project":
      s.name = str(a.name);
      s.deadline = a.deadline ? date(a.deadline) : "";
      break;
    case "staff": {
      const n = str(a.name, 50);
      check(!s.staff.includes(n), "Name already exists");
      s.staff.push(n);
      break;
    }
    case "schedule": {
      check(
        /^\d{1,3}$/.test(a.floor) &&
          sections[a.section] &&
          categories.includes(a.category),
        "Invalid scope",
      );
      const start = date(a.start),
        end = date(a.end);
      check(start <= end, "Deadline precedes start");
      s.schedules[[a.floor, a.section, a.category].join("/")] = { start, end };
      break;
    }
    case "dispatch":
      check(
        t && Array.isArray(a.crew) && a.crew.every((x) => s.staff.includes(x)),
        "Invalid assignment",
      );
      t.crew = [...new Set(a.crew)];
      t.when = date(a.when);
      break;
    case "join":
      check(t, "Missing task");
      if (!t.crew.includes(actor)) t.crew.push(actor);
      if (t.when < today) t.when = today;
      break;
    case "leave":
      check(t, "Missing task");
      t.crew = t.crew.filter((x) => x !== actor);
      break;
    case "step":
      check(
        t?.crew.includes(actor) &&
          t.steps[a.index] &&
          typeof a.done === "boolean",
        "Join this job first",
      );
      check(!t.block || !a.done, "Resolve blocker first");
      t.steps[a.index].done = a.done;
      detail = t.steps[a.index].label;
      break;
    case "block":
    case "resolve":
      check(t?.crew.includes(actor), "Join this job first");
      t.block =
        a.op === "block"
          ? { note: str(a.note || "Needs review"), photo: a.photo || "" }
          : null;
      detail = t.block?.note || "";
      break;
    case "extra":
    case "punch": {
      const u = a.unit ? unit(a.unit) : "";
      check(u || a.op === "extra", "Enter unit");
      const n = task(
        u,
        a.op === "extra" ? "Extra" : "Punch",
        a.op === "extra" ? str(a.category) : "Fix",
        str(a.title),
        ["Complete"],
        today,
      );
      n.location = str(a.location);
      n.note = (a.note || "").slice(0, 500);
      n.photo = a.photo || "";
      id = n.id;
      s.tasks.push(n);
      break;
    }
    case "draft": {
      check(Array.isArray(a.rows) && a.rows.length <= 250, "Maximum 250 rows");
      const rows = a.rows.map((r) => ({
        unit: unit(r.unit),
        category: categories.includes(r.category)
          ? r.category
          : (() => {
              throw Error("Invalid trade");
            })(),
        title: str(r.title),
        steps: r.steps.map((x) => str(x)),
      }));
      check(
        rows.every((r) => r.steps.length > 0 && r.steps.length <= 50),
        "Add 1–50 steps per row",
      );
      s.drafts = [{ rows, file: a.file || "", id: crypto.randomUUID() }];
      break;
    }
    case "publish": {
      const d = s.drafts[0];
      check(
        d && d.id === a.draftId && d.rows.length,
        "Review the current draft",
      );
      for (const r of d.rows)
        s.tasks.push(
          task(r.unit, "Install", r.category, r.title, r.steps, today),
        );
      s.drafts = [];
      break;
    }
    default:
      throw Error("Unknown action");
  }
  s.events.push({
    at: now.toISOString(),
    day: today,
    actor,
    op: a.op,
    id,
    detail,
    done: a.op === "step" ? a.done : undefined,
  });
  return s;
}
export function report(s, on = day(new Date(), s.tz)) {
  const rows = [];
  for (const t of s.tasks) {
    const ev = s.events.filter((e) => e.day === on && e.id === t.id);
    if (!ev.length && t.when !== on) continue;
    const state = status(t);
    if (state === "Completed" && !ev.some((e) => e.op === "step" && e.done))
      continue;
    rows.push({
      group:
        (t.unit
          ? "Floor " + floor(t.unit) + " · Section " + section(t.unit)
          : "Site") +
        " / " +
        t.kind,
      line:
        (state === "Completed"
          ? "Completed"
          : t.block
            ? "Blocked"
            : "Incomplete") +
        " · " +
        [t.unit, t.title, t.location].filter(Boolean).join(" · ") +
        " (" +
        t.steps.filter((x) => x.done).length +
        "/" +
        t.steps.length +
        ")" +
        (t.block ? " — " + t.block.note : ""),
    });
  }
  return [
    s.name,
    on,
    ...[...new Set(rows.map((r) => r.group))]
      .sort()
      .flatMap((g) => [
        "",
        g,
        ...rows.filter((r) => r.group === g).map((r) => r.line),
      ]),
    ...(!rows.length ? ["No work recorded."] : []),
  ].join("\n");
}
