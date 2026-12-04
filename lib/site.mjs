export const sections = {
  A: ["12", "13", "14", "15"],
  B: ["09", "10", "11", "16"],
  C: ["01", "02", "07", "08"],
  D: ["03", "04", "05", "06"],
};
// Unit type by suffix — every floor (1–6) has the same layout.
export const unitTypes = {
  "01": "A1b", "02": "C1", "03": "C1a", "04": "F2 Adapt.",
  "05": "E1", "06": "A1", "07": "A1", "08": "A1",
  "09": "A1", "10": "A1a", "11": "C1", "12": "D1",
  "13": "B1", "14": "B1", "15": "F1", "16": "D2",
};
export const unitType = (u) => unitTypes[String(u).slice(-2)] || "";
export const floors = ["6", "5", "4", "3", "2", "1"];
// Units that have the A1 room schematic (used by the punch-item map picker).
export const layouts = Object.fromEntries(
  floors.flatMap((f) =>
    Object.keys(unitTypes)
      .filter((s) => unitTypes[s] === "A1")
      .map((s) => [f + s, "A1"]),
  ),
);
// Door types and the hardware each one needs. Every door gets casing on both sides.
export const doorTypes = [
  { key: "entry", label: "Entry door", hw: { "Entry lock": 1 } },
  { key: "masterBed", label: "Master bedroom door", hw: { "Privacy lock": 1 } },
  { key: "guestBed", label: "Guest bedroom door", hw: { "Passage lock": 1 } },
  { key: "bath", label: "Bathroom door", hw: { "Privacy lock": 1 } },
  { key: "pocket", label: "Pocket door", hw: { "Pocket privacy lock": 1 } },
  { key: "laundry", label: "Laundry door", hw: { "Dummy handle": 1, "Laundry lock plate": 1 } },
  { key: "laundryDouble", label: "Double swing door (laundry)", hw: { "Dummy handle": 2, "Laundry lock plate": 1 } },
  { key: "closetSwing", label: "Closet swing door", hw: { "Dummy handle": 1, "Laundry lock plate": 1 } },
  { key: "bypass", label: "Bypass closet door", hw: { "Bypass handle set": 1 } },
  { key: "den", label: "Den glass door", hw: { "Passage lock": 1 } },
  { key: "balcony", label: "Balcony swing door", hw: { "Deadbolt": 1, "Passage lock": 1 } },
];
const d = (o) => ({ doors: o.doors, sills: o.sills, baths: o.doors.bath || 1 });
// Accessories installed in every bathroom (editable in Site status).
export const defaultBathHw = {
  "Towel bar": 1,
  "Towel ring": 1,
  "Toilet paper holder": 1,
  "Robe hook": 1,
};
export const bathHwOf = (s) => s?.bathHw || defaultBathHw;
// Draft read from the Level 6 plan — editable in Site status.
export const defaultSpecs = {
  A1: d({ doors: { entry: 1, bath: 1, pocket: 1, bypass: 1 }, sills: 2 }),
  A1a: d({ doors: { entry: 1, bath: 1, pocket: 1, bypass: 1 }, sills: 2 }),
  A1b: d({ doors: { entry: 1, bath: 1, pocket: 1, bypass: 1 }, sills: 2 }),
  B1: d({ doors: { entry: 1, masterBed: 1, bath: 1, bypass: 1, laundry: 1, balcony: 1 }, sills: 3 }),
  C1: d({ doors: { entry: 1, masterBed: 1, bath: 1, bypass: 1, laundry: 1, balcony: 1 }, sills: 3 }),
  C1a: d({ doors: { entry: 1, masterBed: 1, bath: 1, bypass: 1, laundry: 1, balcony: 1 }, sills: 3 }),
  D1: d({ doors: { entry: 1, masterBed: 1, bath: 1, bypass: 1, laundryDouble: 1, balcony: 1 }, sills: 4 }),
  E1: d({ doors: { entry: 1, masterBed: 1, den: 1, bath: 1, bypass: 1, laundry: 1, balcony: 1 }, sills: 3 }),
  D2: d({ doors: { entry: 1, masterBed: 1, guestBed: 1, bath: 2, bypass: 2, laundry: 1, balcony: 1 }, sills: 4 }),
  F1: d({ doors: { entry: 1, masterBed: 1, guestBed: 1, bath: 2, bypass: 2, laundry: 1, balcony: 1 }, sills: 4 }),
  "F2 Adapt.": d({ doors: { entry: 1, masterBed: 1, guestBed: 1, bath: 2, bypass: 2, laundry: 1, balcony: 1 }, sills: 4 }),
};
// Metal doors per floor: hallway, stairs, electrical; entrance on floor 1.
export const defaultMetal = Object.fromEntries(floors.map((f) => [f, 3]));
export const specsOf = (s) => ({ ...defaultSpecs, ...(s?.specs || {}) });
export const metalOf = (s) => ({ ...defaultMetal, ...(s?.metal || {}) });
// Totals for a list of units: doors by type, casings, hardware, sills.
export function takeoff(s, units) {
  const specs = specsOf(s),
    out = { doors: 0, casings: 0, sills: 0, baths: 0, byType: {}, hw: {}, bathHw: {} };
  for (const u of units) {
    const sp = specs[unitType(u)];
    if (!sp) continue;
    out.sills += sp.sills || 0;
    out.baths = (out.baths || 0) + (sp.baths || 0);
    for (const [h, k] of Object.entries(bathHwOf(s)))
      out.bathHw[h] = (out.bathHw[h] || 0) + k * (sp.baths || 0);
    for (const t of doorTypes) {
      const n = sp.doors[t.key] || 0;
      if (!n) continue;
      out.doors += n;
      out.byType[t.label] = (out.byType[t.label] || 0) + n;
      for (const [h, k] of Object.entries(t.hw)) out.hw[h] = (out.hw[h] || 0) + k * n;
    }
  }
  out.casings = out.doors * 2;
  return out;
}
export const categories = [
  "Door casing",
  "Window sill",
  "Baseboard",
  "Hardware",
];
export const section = (u) =>
  Object.keys(sections).find((k) => sections[k].includes(u.slice(-2)));
export const floor = (u) => u.slice(0, -2);
export const SITE_TZ = "America/Vancouver";
export function day(time = new Date(), tz = SITE_TZ) {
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
// Unfinished work from an earlier day carries over to today.
export const carried = (t, today) => t.when < today && !t.steps.every((x) => x.done);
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
// Demo data: every floor/section/category in a realistic mix of states.
const DEMO_STAFF = ["Ivan", "Ricky", "Ehsan", "Kyle", "Winter"];
const CAT_TITLE = { "Door casing": "Door casing", "Window sill": "Window sills", Baseboard: "Baseboard", Hardware: "Door hardware" };
function demoSteps(u, c, specs = defaultSpecs) {
  const sp = specs[unitType(u)];
  const doors = doorTypes.filter((t) => sp.doors[t.key]);
  if (c === "Door casing") return doors.map((t) => t.label + (sp.doors[t.key] > 1 ? " ×" + sp.doors[t.key] : ""));
  if (c === "Hardware") return doors.map((t) => Object.keys(t.hw).join(" + ") + " · " + t.label);
  if (c === "Window sill") return Array.from({ length: sp.sills }, (_, i) => "Sill " + (i + 1));
  return ["Living room", "Bedroom", "Bathroom", "Hallway"];
}
function demoTasks(today) {
  const out = [];
  const shift = (n) => day(new Date(Date.parse(today) + n * 86400000), "UTC");
  let k = 0;
  // How far along each floor is: 6 nearly done → 1 not started.
  const stage = { 6: 0.9, 5: 0.65, 4: 0.4, 3: 0.2, 2: 0.05, 1: -1 };
  for (const f of floors) {
    if (stage[f] < 0) continue;
    for (const [sec, xs] of Object.entries(sections))
      categories.forEach((c, ci) => {
        for (const x of xs) {
          const u = f + x;
          k++;
          // Deterministic spread of progress per unit/category.
          const r = ((k * 37 + ci * 11 + Number(x) * 7) % 100) / 100;
          const p = stage[f] - ci * 0.12 + (r - 0.5) * 0.5;
          if (p < -0.15) continue; // not started → no task yet
          const t = task(u, "Install", c, CAT_TITLE[c], demoSteps(u, c), today);
          const a = DEMO_STAFF[(k + ci) % DEMO_STAFF.length];
          const b = DEMO_STAFF[(k + ci + 2) % DEMO_STAFF.length];
          if (p >= 0.75) {
            t.crew = [a];
            t.steps.forEach((s) => (s.done = true));
            t.when = shift(-((k % 9) + 1));
          } else if (p >= 0.35) {
            t.crew = r > 0.6 ? [a, b] : [a];
            if (k % 3 === 0) t.when = shift(-((k % 2) + 1));
            const n = Math.max(1, Math.round(t.steps.length * (p - 0.2)));
            t.steps.forEach((s, i) => (s.done = i < Math.min(n, t.steps.length - 1)));
          } else if (p >= 0.1) {
            t.crew = [a];
            t.when = shift(k % 3);
          } else {
            t.when = shift((k % 5) + 2);
          }
          if (k % 23 === 0 && p < 0.75 && p >= 0.1) {
            t.crew = t.crew.length ? t.crew : [a];
            t.block = { note: ["Missing material", "Wall not ready", "Damaged casing", "Wrong hardware delivered"][k % 4], photo: "" };
          }
          out.push(t);
        }
      });
  }
  // A few punch items and extras.
  const punch = [
    ["605", "Punch", "Fix", "Scratched entry casing", "Entry", ["Ivan"], false],
    ["612", "Punch", "Fix", "Gap at bathroom casing", "Bathroom door", ["Kyle"], true],
    ["511", "Punch", "Fix", "Loose bypass handle", "Bedroom closet", [], false],
    ["615", "Extra", "Hardware", "Add door stops", "All doors", ["Winter"], false],
  ];
  for (const [u, kind, cat, title, loc, crew, done] of punch) {
    const t = task(u, kind, cat, title, ["Complete"], today, crew);
    t.location = loc;
    if (done) t.steps[0].done = true;
    out.push(t);
  }
  return out;
}
// Small fixed fixture used by the tests.
function basicTasks(when) {
  return [
    task("606", "Install", "Door casing", "Entry casing", ["Fit casing", "Finish joints"], when, ["Alex"]),
    task("607", "Install", "Hardware", "Bypass handle", ["Fit handle"], when, ["Jo"]),
    task("608", "Install", "Window sill", "Window sill", ["Fit sill"], when),
    task("609", "Install", "Baseboard", "Baseboard", ["Fit baseboard"], when),
  ];
}
export function seed(demo = true, tz = SITE_TZ, full = true) {
  const when = day(new Date(), tz);
  return {
    name: demo ? "Ravenna" : "Finishing project",
    tz,
    deadline: "",
    staff: demo ? (full ? DEMO_STAFF : ["Alex", "Jo", "Sam"]) : ["Supervisor"],
    schedules: {},
    drafts: [],
    events: [],
    tasks: demo
      ? full
        ? demoTasks(when)
        : basicTasks(when)
      : [],
  };
}
export function apply(s, a, actor, admin, now = new Date()) {
  check(s.staff.includes(actor), "Choose your name");
  const today = day(now, s.tz),
    t = s.tasks.find((x) => x.id === a.id);
  const privileged = [
    "staff",
    "staffRename",
    "staffRemove",
    "schedule",
    "dispatch",
    "assignCategory",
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
    case "spec": {
      const sp = specsOf(s)[a.type];
      check(sp, "Unknown unit type");
      const num = (x) => {
        const n = Number(x);
        check(Number.isInteger(n) && n >= 0 && n <= 20, "Use a whole number 0–20");
        return n;
      };
      const doors = {};
      for (const t of doorTypes) {
        const n = num(a.doors?.[t.key] ?? 0);
        if (n) doors[t.key] = n;
      }
      s.specs = { ...(s.specs || {}), [a.type]: { doors, sills: num(a.sills), baths: num(a.baths ?? sp.baths ?? 1) } };
      detail = a.type;
      break;
    }
    case "bathhw": {
      check(a.items && typeof a.items === "object", "Invalid list");
      const items = {};
      for (const [k, v] of Object.entries(a.items)) {
        const n = Number(v);
        const name = String(k).trim().slice(0, 60);
        check(Number.isInteger(n) && n >= 0 && n <= 20, "Use a whole number 0–20");
        if (name && n) items[name] = n;
      }
      s.bathHw = items;
      break;
    }
    case "metal": {
      check(floors.includes(String(a.floor)), "Unknown floor");
      const n = Number(a.count);
      check(Number.isInteger(n) && n >= 0 && n <= 50, "Use a whole number 0–50");
      s.metal = { ...(s.metal || {}), [a.floor]: n };
      detail = "Floor " + a.floor;
      break;
    }
    case "staffRename": {
      const from = a.from,
        to = str(a.name, 50);
      check(s.staff.includes(from), "Unknown person");
      check(from !== actor, "You can't rename yourself while signed in");
      check(to === from || !s.staff.includes(to), "Name already exists");
      const swap = (n) => (n === from ? to : n);
      s.staff = s.staff.map(swap);
      for (const t of s.tasks) {
        t.crew = t.crew.map(swap);
        for (const x of t.steps) if (x.rejectedBy) x.rejectedBy = x.rejectedBy.map(swap);
      }
      detail = from + " → " + to;
      break;
    }
    case "staffRemove": {
      check(s.staff.includes(a.name), "Unknown person");
      check(a.name !== actor, "You can't remove yourself while signed in");
      check(s.staff.length > 1, "Keep at least one person");
      s.staff = s.staff.filter((n) => n !== a.name);
      for (const t of s.tasks) {
        t.crew = t.crew.filter((n) => n !== a.name);
        for (const x of t.steps) if (x.rejectedBy) x.rejectedBy = x.rejectedBy.filter((n) => n !== a.name);
      }
      detail = a.name;
      break;
    }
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
    case "assignCategory": {
      // Add/remove people on every unit of one floor · section · category.
      check(
        floors.includes(String(a.floor)) && sections[a.section] && categories.includes(a.category),
        "Invalid scope",
      );
      const add = (a.add || []).filter((n) => s.staff.includes(n));
      const remove = (a.remove || []).filter((n) => s.staff.includes(n));
      const when = a.when ? date(a.when) : today;
      const only = a.unit ? [String(a.unit).slice(-2)] : sections[a.section];
      check(only.every((x) => sections[a.section].includes(x)), "Unit not in section");
      for (const x of only) {
        const u = String(a.floor) + x;
        let t = s.tasks.find((t) => t.unit === u && t.kind === "Install" && t.category === a.category);
        if (!t) {
          if (!add.length) continue;
          t = task(u, "Install", a.category, CAT_TITLE[a.category], demoSteps(u, a.category, specsOf(s)), when);
          s.tasks.push(t);
        }
        t.crew = [...new Set([...t.crew.filter((n) => !remove.includes(n)), ...add])];
        if (add.length && t.when < when) t.when = when;
        for (const st of t.steps)
          if (st.rejectedBy) st.rejectedBy = st.rejectedBy.filter((n) => !add.includes(n));
      }
      detail = [a.floor, a.section, a.category].join("/");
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
      // Ticking an item means this person is working on it again.
      if (a.done)
        t.steps[a.index].rejectedBy = (t.steps[a.index].rejectedBy || []).filter((n) => n !== actor);
      detail = t.steps[a.index].label;
      break;
    case "reject":
      check(
        t?.crew.includes(actor) &&
          t.steps[a.index] &&
          typeof a.rejected === "boolean",
        "Join this job first",
      );
      {
        // Rejecting unassigns only this person from this item; others keep it.
        const st = t.steps[a.index];
        const by = (st.rejectedBy || []).filter((n) => n !== actor);
        st.rejectedBy = a.rejected ? [...by, actor] : by;
        delete st.rejected;
      }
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
