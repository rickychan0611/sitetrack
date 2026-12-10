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
// Units that have the A1 room schematic.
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
  // Den with a regular swing door (unit 05).
  { key: "denSwing", label: "Den door", hw: { "Passage lock": 1 } },
  // Bathroom doors and the master bedroom door get a privacy lock; other bedrooms a passage lock.
  { key: "bath", label: "Bathroom door", hw: { "Privacy lock": 1 } },
  { key: "pocket", label: "Pocket door", hw: { "Pocket privacy lock": 1 } },
  { key: "laundry", label: "Laundry door", hw: { "Dummy handle": 1, "Laundry lock plate": 1 } },
  { key: "laundryDouble", label: "Double swing door (laundry)", hw: { "Dummy handle": 2, "Laundry lock plate": 1 } },
  { key: "closetSwing", label: "Closet swing door", hw: { "Dummy handle": 1, "Laundry lock plate": 1 } },
  { key: "bypass", label: "Bypass closet door", hw: { "Bypass handle set": 1 } },
  // Glass sliding door (units 02, 03, 11). It slides, so it has no lock in Door hardware.
  { key: "den", label: "Glass sliding door", hw: {} },
  // Patio sliding door (units 02–05 and 11–16). It also gets a sill (see Window sill).
  { key: "balcony", label: "Patio door", hw: { "Deadbolt": 1, "Passage lock": 1 } },
];
const d = (o) => ({ doors: o.doors, sills: o.sills, baths: o.doors.bath || 1 });
// Accessories installed in every bathroom (editable in Site status).
// Interior swing doors (the "Door installation" category). Entry, patio,
// pocket, bypass and glass sliding doors are not included (glass sliding has its own category).
export const swingDoorKeys = ["masterBed", "guestBed", "denSwing", "bath", "laundry", "laundryDouble", "closetSwing"];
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
  C1: d({ doors: { entry: 1, masterBed: 1, den: 1, bath: 1, bypass: 1, laundry: 1, balcony: 1 }, sills: 3 }),
  C1a: d({ doors: { entry: 1, masterBed: 1, den: 1, bath: 1, bypass: 1, laundry: 1, balcony: 1 }, sills: 3 }),
  D1: d({ doors: { entry: 1, masterBed: 1, bath: 1, bypass: 1, laundryDouble: 1, balcony: 1 }, sills: 4 }),
  E1: d({ doors: { entry: 1, masterBed: 1, guestBed: 1, denSwing: 1, bath: 1, bypass: 1, laundry: 1, balcony: 1 }, sills: 3 }),
  D2: d({ doors: { entry: 1, masterBed: 1, guestBed: 1, bath: 2, bypass: 2, laundry: 1, balcony: 1 }, sills: 4 }),
  F1: d({ doors: { entry: 1, masterBed: 1, guestBed: 2, bath: 2, bypass: 2, laundry: 1, balcony: 1 }, sills: 4 }),
  "F2 Adapt.": d({ doors: { entry: 1, masterBed: 1, guestBed: 2, bath: 2, bypass: 2, laundryDouble: 1, balcony: 1 }, sills: 4 }),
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
    out.sills += (sp.sills || 0) + (sp.doors?.balcony || 0); // every window, plus the patio door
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
// Work done unit by unit, inside a floor section.
export const unitCategories = [
  "Door installation",
  "Glass sliding door",
  "Door casing",
  "Window sill",
  "Baseboard",
  "Pocket doors",
  "Bypass doors",
  "Door hardware",
  "Entry door closer",
  "Bathroom hardware",
];
// Work done once per floor in the common areas (no section): metal doors.
export const floorCategories = ["Metal doors", "Metal door hardware", "Metal door closer"];
export const categories = [...unitCategories, ...floorCategories];
export const isFloorCategory = (c) => floorCategories.includes(c);
// "Hardware" was split into Door hardware and Bathroom hardware.
const RENAMED = { Hardware: "Door hardware", "Den glass door": "Glass sliding door" };
// Item names that changed; ticks are kept.
const RENAMED_ITEMS = [["Den glass door", "Glass sliding door"], ["Balcony swing door", "Patio door"]];
// Bring saved data up to date with the current category names. Safe to run every time.
export function upgrade(s) {
  if (!s) return s;
  // Glass sliding doors are in units 02, 03 and 11 (types C1, C1a), not 05 (E1). Applied once to saved room types too.
  if (!s.migrated?.glassSliding) {
    for (const [type, n] of [["C1", 1], ["C1a", 1], ["E1", 0]]) {
      const sp = s.specs?.[type];
      if (!sp) continue;
      sp.doors = { ...sp.doors };
      if (n) sp.doors.den = n;
      else delete sp.doors.den;
    }
    s.migrated = { ...(s.migrated || {}), glassSliding: true };
  }
  // Checked against the Level 6 plan: 05 has a bedroom + master and a den swing door; 15 has
  // 3 bedrooms; 04 has a double laundry door. Applied once to saved room types too.
  if (!s.migrated?.planCheck) {
    const fix = { E1: { guestBed: 1, denSwing: 1 }, F1: { guestBed: 2 }, "F2 Adapt.": { laundryDouble: 1, laundry: 0 } };
    for (const [type, ch] of Object.entries(fix)) {
      const sp = s.specs?.[type];
      if (!sp) continue;
      sp.doors = { ...sp.doors };
      for (const [k, n] of Object.entries(ch)) if (n) sp.doors[k] = n; else delete sp.doors[k];
    }
    s.migrated = { ...(s.migrated || {}), planCheck: true };
  }
  for (const t of s.tasks || []) {
    if (RENAMED[t.category]) {
      if (t.title === catTitle(t.category)) t.title = catTitle(RENAMED[t.category]);
      t.category = RENAMED[t.category];
    }
    if (!t.oneDay) for (const st of t.steps || []) for (const [a, b] of RENAMED_ITEMS) if (st.label?.includes(a)) st.label = st.label.replace(a, b);
    // The glass sliding door has no lock: drop its old hardware item.
    if (t.category === "Door hardware" && !t.oneDay && t.steps?.some((x) => /^Passage lock · Glass sliding door/.test(x.label)))
      t.steps = t.steps.filter((x) => !/^Passage lock · Glass sliding door/.test(x.label));
    // Bathroom doors use a privacy lock (undoes a short-lived switch to passage lock; ticks are kept).
    if (t.category === "Door hardware" && !t.oneDay)
      for (const st of t.steps || []) if (st.label === "Passage lock · Bathroom door") st.label = "Privacy lock · Bathroom door";
    // Keep unfinished jobs' checklists in step with the room types (e.g. a unit type that gained a
    // bedroom, or items that now show "×2"). Only checklists whose every item still matches a new
    // item (same name, or the new name starts with it) are rebuilt; ticks carry over.
    syncSteps(s, t);
    // Per-day records, recovered from saved history so past days stay true.
    if (!t.oneDay && !t.days) {
      const days = {};
      const revs = s.reportHistory?.[t.id] || {};
      for (const k of Object.keys(revs).sort()) {
        const v = revs[k];
        if (v?.crew?.length && v.when) days[v.when] = [...v.crew];
      }
      if (t.crew?.length) days[t.when] = [...t.crew];
      t.days = days;
    }
    if (t.oneDay && !t.ref) t.ref = "OD-" + (s.seq = (s.seq || 0) + 1);
    if (t.fixed && !t.fixes) t.fixes = [t.fixed];
    if (t.note && !t.notes) {
      t.notes = [{ text: t.note, by: "Supervisor", on: t.when, sup: true }];
      delete t.note;
    }
    // The app says "Level" instead of "Floor".
    if ((t.oneDay || t.common) && /^Floor \d/.test(t.location || "")) t.location = t.location.replace(/^Floor /, "Level ");
  }
  for (const d of s.drafts || []) for (const r of d.rows || []) if (RENAMED[r.category]) r.category = RENAMED[r.category];
  for (const k of Object.keys(s.schedules || {})) {
    const parts = k.split("/");
    if (!RENAMED[parts[2]]) continue;
    const key = [parts[0], parts[1], RENAMED[parts[2]]].join("/");
    s.schedules[key] ??= s.schedules[k];
    delete s.schedules[k];
  }
  return s;
}
// Site cleaning & maintenance items that go on every day's log (editable by the supervisor).
export const defaultUpkeep = ["Cleaned saw room."];
export const upkeepOf = (s) => s?.upkeep || defaultUpkeep;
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
// After a room type or the bathroom list changes, rebuild the checklist of existing unit
// jobs that aren't finished, so today's cards match. Items with the same name keep their
// tick and any problem; finished jobs are left as they were.
const SPEC_CATS = ["Door installation", "Glass sliding door", "Door casing", "Window sill", "Pocket doors", "Bypass doors", "Door hardware", "Entry door closer", "Bathroom hardware"];
function syncSteps(s, t) {
  if (!t.unit || t.oneDay || !SPEC_CATS.includes(t.category) || !t.steps?.length || status(t) === "Completed") return;
  const now = unitSteps(t.unit, t.category, specsOf(s), bathHwOf(s));
  if (!now.length || now.join("\n") === t.steps.map((x) => x.label).join("\n")) return;
  const used = new Set(), carry = new Map();
  const older = oldItems(t, specsOf(s)[unitType(t.unit)], bathHwOf(s));
  for (const st of t.steps) {
    // An item from an older format ("A + B · Door", "… ×2", "2 × Towel bar") becomes
    // the single items it covered; a tick carries to each.
    const was = older.get(st.label)?.filter((x) => now.includes(x) && !used.has(x));
    if (was?.length) {
      for (const x of was) { used.add(x); carry.set(x, st); }
      continue;
    }
    // An older "… ×2" item becomes one item per door; a tick carries to each.
    const many = /^(.*) ×(\d+)$/.exec(st.label);
    if (many) {
      const each = Array.from({ length: +many[2] }, (_, i) => many[1] + " " + (i + 1)).filter((x) => now.includes(x) && !used.has(x));
      if (each.length) {
        for (const x of each) { used.add(x); carry.set(x, st); }
        continue;
      }
    }
    const m = now.includes(st.label) && !used.has(st.label) ? st.label : now.find((x) => !used.has(x) && x.startsWith(st.label + " "));
    if (!m) {
      // An untouched item the room type no longer has (e.g. a door the unit doesn't have) is
      // dropped; a ticked or hand-made item means the checklist is left alone.
      const known = doorTypes.some((d) => st.label.includes(d.label)) || /^(Sill|Patio door sill)( \d|$)/.test(st.label);
      if (st.done || st.problem || !known) return;
      continue;
    }
    used.add(m);
    carry.set(m, st);
  }
  if (!carry.size) return;
  t.steps = now.map((label) => (carry.has(label) ? { ...carry.get(label), label } : { label, done: false }));
}
// Older ways the hardware items were written, each mapped to today's single items.
function oldItems(t, sp, bathHw) {
  const out = new Map();
  if (!sp) return out;
  const add = (k, v) => out.set(k, [...(out.get(k) || []), ...v]);
  if (t.category === "Door hardware") {
    for (const d of doorTypes) {
      const n = Number(sp.doors[d.key]) || 0;
      if (!n || !Object.keys(d.hw).length) continue;
      const combo = Object.keys(d.hw).join(" + ");
      const per = (door) => Object.entries(d.hw).flatMap(([h, k]) => numbered(k, h).map((x) => x + " · " + door));
      const doorsN = numbered(n, d.label);
      // The oldest form had no count; tie it to the first door only, so a door added since stays unticked.
      add(combo + " · " + d.label, per(doorsN[0]));
      if (n > 1) add(combo + " · " + d.label + " ×" + n, doorsN.flatMap(per));
      for (const door of doorsN) add(combo + " · " + door, per(door));
    }
  }
  if (t.category === "Bathroom hardware") {
    const baths = Number(sp.baths ?? 1) || 0;
    for (let b = 1; b <= baths; b++)
      for (const [h, k] of Object.entries(bathHw))
        if (k > 1) add(k + " × " + h + (baths > 1 ? " · Bath " + b : ""), numbered(k, h).map((x) => x + (baths > 1 ? " · Bath " + b : "")));
  }
  return out;
}
// Only checklists that were made from the old room type are rebuilt (hand-made ones are kept).
function refreshSteps(s, which, oldSpecs, oldBath) {
  const specs = specsOf(s), bath = bathHwOf(s);
  for (const t of s.tasks) {
    if (!t.unit || t.oneDay || !which(t) || status(t) === "Completed") continue;
    const was = unitSteps(t.unit, t.category, oldSpecs, oldBath);
    if (was.join("\n") !== t.steps.map((x) => x.label).join("\n")) continue;
    const labels = unitSteps(t.unit, t.category, specs, bath);
    if (!labels.length || labels.join("\n") === t.steps.map((x) => x.label).join("\n")) continue;
    const old = new Map(t.steps.map((x) => [x.label, x]));
    t.steps = labels.map((label) => old.get(label) || { label, done: false });
  }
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
// ----- Per-day assignments -----
// A job (unit + category) can be worked on several days. Who is on it is kept
// per day in task.days = { "2026-12-05": ["Ivan"], ... }. task.crew/task.when
// mirror the current day (today, else the next planned day, else the last one).
// Older tasks without .days use .when/.crew, and the saved history for past days.
export const crewOn = (t, d) => (t.days ? t.days[d] || [] : t.when === d ? t.crew : []);
export function crewAt(s, t, d) {
  if (t.days) return t.days[d] || [];
  const f = factsAt(s, t, d);
  return f && f.when === d ? f.crew : [];
}
// Everyone on a job on any day (may tick, reject or report a blocker).
export const everyone = (t) => [...new Set([...t.crew, ...(t.days ? Object.values(t.days).flat() : [])])];
export const plannedDays = (t) => (t.days ? Object.keys(t.days).filter((d) => t.days[d].length).sort() : t.crew.length ? [t.when] : []);
function syncTask(t, today) {
  const ds = Object.keys(t.days).sort();
  const pick = t.days[today] ? today : ds.find((d) => d > today) || ds.at(-1);
  if (pick) {
    t.when = pick;
    t.crew = [...t.days[pick]];
  } else t.crew = [];
}
// Write one day's crew for a job. An empty crew removes that day's record.
function setDay(t, d, crew, today) {
  if (!t.days) t.days = t.crew.length ? { [t.when]: [...t.crew] } : {};
  const next = [...new Set(crew)];
  if (next.length) t.days[d] = next;
  else delete t.days[d];
  syncTask(t, today);
}
// A job record with nothing on it: no day assigned, no progress, no status,
// blocker, note or due date. Unassigning down to this removes the record.
const idle = (t) =>
  !t.oneDay && !plannedDays(t).length && !t.crew.length && !t.steps.some((x) => x.done) &&
  !t.statusOverride && !t.block && !t.note && !t.notes?.length && !t.due && !t.rework;
// A photo or PDF attached to a note: { path, name }.
function fileOf(f) {
  if (!f) return null;
  check(/^doc-[a-f0-9-]{36}\.(pdf|jpg|png)$/.test(f.path || ""), "Invalid file");
  return { path: f.path, name: str(f.name || "file", 80) };
}
// Reopen a completed job for a fix (keeps its ticks and its history).
function reopen(t, note, actor, when, file) {
  t.rework = { note: str(note, 300), on: when, by: actor };
  delete t.statusOverride;
  // The fix and its file (e.g. the deficiency PDF) also go in the job's notes.
  t.notes = [...(t.notes || []), { text: "Fix: " + str(note, 300), by: actor, on: when, sup: true, ...(file ? { file } : {}) }].slice(-50);
}
function removeTask(s, t) {
  s.tasks = s.tasks.filter((x) => x !== t);
  if (s.reportHistory) delete s.reportHistory[t.id];
}
// A job's due date: its own (older jobs and one-day tasks), otherwise its section's.
export function dueOf(s, t) {
  if (!t) return "";
  if (t.due) return t.due;
  const fl = t.unit ? String(t.unit)[0] : t.oneDay ? String(t.floor) : "";
  const sec = t.unit ? section(t.unit) : t.oneDay ? t.section : "";
  return (fl && sec && s?.sectionDue?.[fl + "/" + sec]) || "";
}
// Short stable ID shown on cards and in the report, e.g. 612-DH, L6-MC, OD-12.
const ABBR = {
  "Door installation": "DI", "Glass sliding door": "GS", "Door casing": "DC", "Window sill": "WS",
  Baseboard: "BB", "Pocket doors": "PD", "Bypass doors": "BD", "Door hardware": "DH",
  "Entry door closer": "EC", "Bathroom hardware": "BH", "Metal doors": "MD",
  "Metal door hardware": "MH", "Metal door closer": "MC",
};
export function taskRef(t) {
  if (t.ref) return t.ref;
  const a = ABBR[t.category] || "J";
  if (t.common) return "L" + t.floor + "-" + a;
  return t.unit ? t.unit + "-" + a : "OD";
}
// Same person, same work, same day = duplicate. Different people on one job is fine.
const norm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const fixedName = (title) =>
  categories.find((c) => norm(c) === norm(title) || norm(catTitle(c)) === norm(title)) || "";
const catIn = (title) =>
  [...categories].sort((a, b) => b.length - a.length).find((c) => norm(title).includes(norm(c)) || norm(title).includes(norm(catTitle(c)))) || "";
const mentions = (title, u) => new RegExp("(^|\\D)" + u + "(\\D|$)").test(title);
export function duplicateWarnings(s, { when, people, slots = [], oneDay = null, excludeId = "" }) {
  const out = [];
  const label = (t) => (t.oneDay ? "the one-day task “" + t.title + "”" : t.category + " · " + (t.unit ? "Unit " + t.unit : "Level " + t.floor));
  const on = formatSiteDay(when);
  for (const p of people)
    for (const t of s.tasks) {
      if (t.id === excludeId || !crewOn(t, when).includes(p)) continue;
      if (oneDay) {
        const same = t.oneDay
          ? t.floor === String(oneDay.floor) && t.section === oneDay.section && norm(t.title) === norm(oneDay.title)
          : t.unit && floor(t.unit) === String(oneDay.floor) && section(t.unit) === oneDay.section &&
            mentions(oneDay.title, t.unit) && (!catIn(oneDay.title) || catIn(oneDay.title) === t.category);
        if (same) out.push(p + " already has " + label(t) + " on " + on);
      }
      if (t.oneDay)
        for (const sl of slots)
          if (sl.unit && t.floor === floor(sl.unit) && t.section === section(sl.unit) && mentions(t.title, sl.unit) &&
              (!catIn(t.title) || catIn(t.title) === sl.category))
            out.push(p + " already has " + label(t) + " on " + on + " (same as " + sl.category + " · Unit " + sl.unit + ")");
    }
  return [...new Set(out)];
}
// Nothing carries over: a job is on a list only for the day the supervisor sets.
// Unfinished work is assigned again for another day.
export const carried = () => false;
export const taskStatuses = ["Unassigned", "Assigned", "In progress", "Completed", "Blocked"];
// A completed job reopened for a fix stays In progress until someone taps "Fix done".
export const automaticStatus = (t) =>
  t.block
    ? "Blocked"
    : t.rework
      ? "In progress"
      : t.steps.every((x) => x.done)
      ? "Completed"
      : t.steps.some((x) => x.done)
        ? "In progress"
        : t.crew.length || plannedDays(t).length
          ? "Assigned"
          : "Unassigned";
export const status = (t) => t.statusOverride?.state || automaticStatus(t);
// Demo data: every floor/section/category in a realistic mix of states.
const DEMO_STAFF = ["Ivan", "Ricky", "Ehsan", "Kyle", "Winter"];
const CAT_TITLE = { "Window sill": "Window sills" };
export const catTitle = (c) => CAT_TITLE[c] || c;
const numbered = (n, name) => (n === 1 ? [name] : Array.from({ length: n }, (_, i) => name + " " + (i + 1)));
// Checklist for one unit and category, from the unit type. Empty = this unit has none.
export function unitSteps(u, c, specs = defaultSpecs, bathHw = defaultBathHw) {
  const sp = specs[unitType(u)];
  if (!sp) return [];
  const doors = doorTypes.filter((t) => sp.doors[t.key]);
  switch (c) {
    case "Door installation":
      return doors.filter((t) => swingDoorKeys.includes(t.key)).flatMap((t) => numbered(Number(sp.doors[t.key]) || 0, t.label));
    case "Glass sliding door": return numbered(Number(sp.doors.den) || 0, "Glass sliding door");
    // One item per door, e.g. "Bathroom door 1", "Bathroom door 2".
    case "Door casing": return doors.flatMap((t) => numbered(Number(sp.doors[t.key]) || 0, t.label));
    case "Window sill": return [...Array.from({ length: sp.sills }, (_, i) => "Sill " + (i + 1)), ...numbered(Number(sp.doors.balcony) || 0, "Patio door sill")];
    case "Baseboard": return ["Living room", "Bedroom", "Bathroom", "Hallway"];
    case "Pocket doors": return numbered(Number(sp.doors.pocket) || 0, "Pocket door");
    case "Bypass doors": return numbered(Number(sp.doors.bypass) || 0, "Bypass door");
    // One item per piece of hardware per door, e.g. "Deadbolt · Patio door", "Passage lock · Patio door".
    case "Door hardware": return doors.flatMap((t) => numbered(Number(sp.doors[t.key]) || 0, t.label)
      .flatMap((d) => Object.entries(t.hw).flatMap(([h, k]) => numbered(k, h).map((x) => x + " · " + d))));
    case "Entry door closer": return sp.doors.entry ? ["Entry door closer"] : [];
    case "Bathroom hardware": {
      const baths = Number(sp.baths ?? 1) || 0;
      return Array.from({ length: baths }, (_, b) =>
        Object.entries(bathHw).flatMap(([h, k]) => numbered(k, h).map((x) => x + (baths > 1 ? " · Bath " + (b + 1) : "")))).flat();
    }
    default: return [];
  }
}
// Checklist for one floor's metal-door category: one line per metal door.
export function floorSteps(f, c, metal = defaultMetal) {
  const n = Number(metal[f]) || 0;
  const name = { "Metal doors": "Metal door", "Metal door hardware": "Hardware · Metal door", "Metal door closer": "Closer · Metal door" }[c];
  return name ? Array.from({ length: n }, (_, i) => name + " " + (i + 1)) : [];
}
const demoSteps = (u, c, specs = defaultSpecs) => unitSteps(u, c, specs);
// Items someone flagged with a problem (just that item can't be done).
export const itemProblems = (t) => (t?.steps || []).map((x, i) => (x.problem ? { ...x.problem, index: i, label: x.label } : null)).filter(Boolean);
// Where a job stands for the site overview: its status, plus fix state.
// A job with an item problem counts as Blocked there, so it isn't missed.
export const overviewState = (t) =>
  !t ? "Not started" : t.rework ? "Fix needed" : itemProblems(t).length && status(t) !== "Completed" ? "Blocked" : status(t);
// Every job on the site for the overview: each unit/level slot (job or not
// started yet) plus one-day tasks dated today or later.
export function siteJobs(s, today = day(new Date(), s.tz)) {
  const out = [];
  for (const f of floors)
    for (const slot of scopeSlots(s, { floor: f })) {
      const t = slotFind(s, slot);
      out.push({ slot, t, floor: f, section: slot.unit ? section(slot.unit) : "", category: slot.category, state: overviewState(t), fixes: t?.fixes?.length || 0 });
    }
  for (const t of s.tasks)
    if (t.oneDay && t.when >= today)
      out.push({ slot: null, t, floor: t.floor, section: t.section, category: "One-day tasks", state: overviewState(t), fixes: t.fixes?.length || 0 });
  return out;
}
// Trade schedules for the overview, as short lines like "6/A/B/Door casing - Dec 4"
// (sections with the same trade and end date are joined). Overdue = ended before today,
// Due soon = ends in the next 2 days; a schedule whose jobs are all done is left out of both.
export function scheduleLines(s, today = day(new Date(), s.tz)) {
  const jobs = siteJobs(s, today);
  const short = (d) => formatSiteDay(d).replace(/^\w+, /, "");
  const groups = new Map();
  for (const [key, v] of Object.entries(s.schedules || {})) {
    if (!v?.end) continue;
    const [fl, sec, cat] = key.split("/");
    const scoped = jobs.filter((x) => x.floor === fl && x.category === cat && (!sec || x.section === sec));
    const done = scoped.length > 0 && scoped.every((x) => x.state === "Completed");
    const kind = done ? "done" : v.end < today ? "overdue" : v.end <= shiftDay(today, 2) ? "soon" : "later";
    const g = fl + "|" + cat + "|" + v.end + "|" + kind;
    if (!groups.has(g)) groups.set(g, { fl, cat, end: v.end, kind, secs: [] });
    groups.get(g).secs.push(sec || "common");
  }
  const list = [...groups.values()]
    .sort((a, b) => a.end.localeCompare(b.end) || a.fl.localeCompare(b.fl) || a.cat.localeCompare(b.cat))
    .map((g) => ({ kind: g.kind, text: [g.fl, ...g.secs.sort(), g.cat].join("/") + " - " + short(g.end) }));
  return {
    overdue: list.filter((x) => x.kind === "overdue").map((x) => x.text),
    soon: list.filter((x) => x.kind === "soon").map((x) => x.text),
    all: list.map((x) => x.text + (x.kind === "done" ? " · done" : "")),
  };
}
// One row of the supervisor table: level, + section, + category, + unit.
function checkScope(a) {
  const scope = { floor: String(a.floor), section: a.section || "", category: a.category || "", unit: a.unit ? String(a.unit) : "" };
  check(floors.includes(scope.floor), "Invalid scope");
  check(!scope.section || sections[scope.section], "Invalid scope");
  check(!scope.category || categories.includes(scope.category), "Invalid scope");
  check(!(scope.section && isFloorCategory(scope.category)), "Metal doors have no section");
  check(!scope.unit || (scope.section && scope.unit.startsWith(scope.floor) && sections[scope.section].includes(scope.unit.slice(-2))), "Unit not in section");
  return scope;
}
// Every task slot (unit + category, or level + metal category) under a scope,
// whether or not a task exists for it yet.
export function scopeSlots(s, { floor: f, section: sec = "", category: c = "", unit = "" }) {
  const out = [];
  const specs = specsOf(s), bath = bathHwOf(s);
  if (!isFloorCategory(c))
    for (const x of sec ? [sec] : Object.keys(sections))
      for (const suf of sections[x]) {
        const u = f + suf;
        if (unit && u !== unit) continue;
        for (const cat of c ? [c] : unitCategories) {
          const has = s.tasks.some((t) => t.unit === u && t.kind === "Install" && t.category === cat);
          if (has || unitSteps(u, cat, specs, bath).length) out.push({ unit: u, category: cat });
        }
      }
  if (!sec && !unit)
    for (const cat of c ? (isFloorCategory(c) ? [c] : []) : floorCategories) {
      const has = s.tasks.some((t) => t.common && t.floor === f && t.category === cat);
      if (has || floorSteps(f, cat, metalOf(s)).length) out.push({ floor: f, category: cat, common: true });
    }
  return out;
}
export const slotFind = (s, slot) =>
  s.tasks.find((t) => (slot.common ? t.common && t.floor === slot.floor : t.unit === slot.unit && t.kind === "Install") && t.category === slot.category);
// The task for a slot. With a date, a missing task is created for that day.
function slotTask(s, slot, when) {
  let t = slotFind(s, slot);
  if (t || !when) return t;
  if (slot.common) t = floorTask(slot.floor, slot.category, floorSteps(slot.floor, slot.category, metalOf(s)), when);
  else t = task(slot.unit, "Install", slot.category, catTitle(slot.category), unitSteps(slot.unit, slot.category, specsOf(s), bathHwOf(s)), when);
  if (!t.steps.length) return null;
  s.tasks.push(t);
  return t;
}
// A floor-level (common area) task: no unit, no section.
function floorTask(f, c, steps, when, crew = []) {
  const t = task("", "Install", c, catTitle(c), steps, when, crew);
  t.common = true;
  t.floor = String(f);
  t.location = "Level " + f + " · common areas";
  return t;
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
      unitCategories.forEach((c, ci) => {
        for (const x of xs) {
          const u = f + x;
          if (!demoSteps(u, c).length) continue;
          k++;
          // Deterministic spread of progress per unit/category.
          const r = ((k * 37 + ci * 11 + Number(x) * 7) % 100) / 100;
          const p = stage[f] - ci * 0.12 + (r - 0.5) * 0.5;
          if (p < -0.15) continue; // not started → no task yet
          const t = task(u, "Install", c, catTitle(c), demoSteps(u, c), today);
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
  // Metal doors on the top floors (common areas, one task per floor).
  for (const [f, done] of [["6", true], ["5", false]])
    for (const c of floorCategories) {
      const t = floorTask(f, c, floorSteps(f, c), today, [DEMO_STAFF[floorCategories.indexOf(c)]]);
      if (done) {
        t.steps.forEach((x) => (x.done = true));
        t.when = shift(-3);
      }
      out.push(t);
    }
  return out;
}
// Small fixed fixture used by the tests.
function basicTasks(when) {
  return [
    task("606", "Install", "Door casing", "Entry casing", ["Fit casing", "Finish joints"], when, ["Alex"]),
    task("607", "Install", "Door hardware", "Bypass handle", ["Fit handle"], when, ["Jo"]),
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
// Save the starting report facts for a task only on days those facts change.
// The first later entry is the task as it stood at the end of the selected day.
function reportFacts(task) {
  return {
    when: task.when, crew: [...task.crew], state: status(task),
    override: !!task.statusOverride, checked: task.steps.map((step) => step.done),
  };
}
export function apply(s, a, actor, admin, now = new Date()) {
  const on = day(now, s.tz);
  const bulk = ["assignCategory", "assignScope", "statusScope", "publish", "staffRemove", "staffRename", "taskMeta", "rework", "addNote"].includes(a.op);
  const affected = bulk ? s.tasks : s.tasks.filter((task) => task.id === a.id);
  const before = new Map(affected.map((task) => [task.id, reportFacts(task)]));
  const length = s.tasks.length;
  applyAction(s, a, actor, admin, now);
  const alive = new Set(s.tasks);
  const changed = [...affected, ...s.tasks.slice(length)].filter((task) => alive.has(task));
  for (const task of changed) {
    const previous = before.get(task.id) || null;
    // Remember each day a job became Completed, so a job finished again the same day
    // it was reopened (or re-done after a wrong "done") still counts in that day's report.
    if (status(task) === "Completed" && previous?.state !== "Completed") {
      s.doneDays ??= {};
      const days = s.doneDays[task.id] ??= [];
      if (!days.includes(on)) days.push(on);
    }
    if (previous && JSON.stringify(previous) === JSON.stringify(reportFacts(task))) continue;
    s.reportHistory ??= {};
    const entries = s.reportHistory[task.id] ??= {};
    if (!Object.hasOwn(entries, on)) entries[on] = previous;
  }
  s.reportHistorySince ??= on;
  return s;
}
function applyAction(s, a, actor, admin, now = new Date()) {
  check(s.staff.includes(actor), "Choose your name");
  const today = day(now, s.tz),
    t = s.tasks.find((x) => x.id === a.id);
  const privileged = [
    "staff",
    "staffRename",
    "staffRemove",
    "schedule",
    "dispatch",
    "supervisorStatus",
    "assignCategory",
    "assignScope",
    "statusScope",
    "draft",
    "publish",
    "project",
    "oneDay",
    "oneDayEdit",
    "oneDayRemove",
    "upkeep",
    "taskRemove",
    "taskMeta",
    "rework",
    "sectionDue",
  ];
  if (privileged.includes(a.op)) check(admin, "Supervisor access required");
  let id = t?.id,
    detail = "";
  switch (a.op) {
    case "upkeep": {
      check(Array.isArray(a.items) && a.items.length <= 20, "Up to 20 items");
      s.upkeep = a.items.map((x) => String(x).trim()).filter(Boolean).map((x) => str(x, 120));
      break;
    }
    case "upkeepNote": {
      // A one-off cleaning or maintenance note for one day's log.
      const on = date(a.on);
      check(on <= today, "Choose today or an earlier day");
      s.upkeepNotes ??= {};
      (s.upkeepNotes[on] ??= []).push({ text: str(a.text, 120), by: actor });
      detail = a.text;
      break;
    }
    case "upkeepNoteRemove": {
      const list = s.upkeepNotes?.[a.on] || [];
      const note = list[a.index];
      check(note, "Note not found");
      check(admin || note.by === actor, "Only the person who added it or a supervisor can remove it");
      list.splice(a.index, 1);
      if (!list.length) delete s.upkeepNotes[a.on];
      break;
    }
    case "project":
      s.name = str(a.name);
      s.deadline = a.deadline ? date(a.deadline) : "";
      break;
    case "spec": {
      const oldSpecs = specsOf(s);
      const sp = oldSpecs[a.type];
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
      refreshSteps(s, (t) => unitType(t.unit) === a.type, oldSpecs, bathHwOf(s));
      detail = a.type;
      break;
    }
    case "bathhw": {
      const oldBath = bathHwOf(s);
      check(a.items && typeof a.items === "object", "Invalid list");
      const items = {};
      for (const [k, v] of Object.entries(a.items)) {
        const n = Number(v);
        const name = String(k).trim().slice(0, 60);
        check(Number.isInteger(n) && n >= 0 && n <= 20, "Use a whole number 0–20");
        if (name && n) items[name] = n;
      }
      s.bathHw = items;
      refreshSteps(s, (t) => t.category === "Bathroom hardware", specsOf(s), oldBath);
      break;
    }
    case "metal": {
      check(floors.includes(String(a.floor)), "Unknown floor");
      const n = Number(a.count);
      check(Number.isInteger(n) && n >= 0 && n <= 50, "Use a whole number 0–50");
      s.metal = { ...(s.metal || {}), [a.floor]: n };
      detail = "Level " + a.floor;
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
        if (t.days) for (const d of Object.keys(t.days)) t.days[d] = t.days[d].map(swap);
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
        if (t.days) for (const d of Object.keys(t.days)) {
          t.days[d] = t.days[d].filter((n) => n !== a.name);
          if (!t.days[d].length) delete t.days[d];
        }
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
      // Floor-level (metal) categories have no section: the key's section part is empty.
      check(
        /^\d{1,3}$/.test(a.floor) &&
          (isFloorCategory(a.category) ? !a.section : sections[a.section] && unitCategories.includes(a.category)),
        "Invalid scope",
      );
      const start = date(a.start),
        end = date(a.end);
      check(start <= end, "Deadline precedes start");
      s.schedules[[a.floor, a.section || "", a.category].join("/")] = { start, end };
      break;
    }
    case "assignCategory":
    case "assignScope": {
      // Add/remove people on every task under one row of the supervisor table:
      // a level, a section, a category, or one unit's category.
      const scope = checkScope(a);
      const add = (a.add || []).filter((n) => s.staff.includes(n));
      const remove = (a.remove || []).filter((n) => s.staff.includes(n));
      const when = a.when ? date(a.when) : today;
      check(when >= today, "Pick today or a later day. Past days stay as they were.");
      const slots = scopeSlots(s, scope);
      check(slots.length || !add.length, isFloorCategory(scope.category) ? "Set the number of metal doors on this level first" : "Nothing to assign here");
      for (const slot of slots) {
        const t = slotTask(s, slot, add.length ? when : null);
        if (!t) continue;
        // Always write that day's record, even when nothing changed (P0-1).
        setDay(t, when, [...crewOn(t, when).filter((n) => !remove.includes(n)), ...add], today);
        if (a.rework && add.length && status(t) === "Completed") reopen(t, a.rework, actor, when, fileOf(a.reworkFile));
        for (const st of t.steps)
          if (st.rejectedBy) st.rejectedBy = st.rejectedBy.filter((n) => !add.includes(n));
        // Unassigning the last person from an untouched job removes the empty record.
        if (remove.length && idle(t)) removeTask(s, t);
      }
      detail = [scope.floor, scope.section || "", scope.category || "", scope.unit || ""].join("/");
      break;
    }
    case "statusScope": {
      // Set (or reset to automatic with null) the status of every task under one row.
      check(a.state === null || taskStatuses.includes(a.state), "Choose a task status");
      const scope = checkScope(a);
      for (const slot of scopeSlots(s, scope)) {
        const t = slotTask(s, slot, a.state ? today : null);
        if (!t) continue;
        if (a.state === null) delete t.statusOverride;
        else t.statusOverride = { state: a.state, actor, worker: "", reason: a.state === "Blocked" && a.reason ? str(a.reason, 500) : "" };
      }
      detail = (a.state || "Automatic") + " · " + [scope.floor, scope.section || "", scope.category || "", scope.unit || ""].join("/");
      break;
    }
    case "setSteps":
      // Put the ticks back exactly as they were (Undo after "Done").
      check(t && (everyone(t).includes(actor) || admin) && Array.isArray(a.done) && a.done.length === t.steps.length, "Join this job first");
      t.steps.forEach((st, i) => (st.done = !!a.done[i]));
      detail = "Undo";
      break;
    case "allSteps":
      // Tick or untick a whole checklist at once.
      check(t && (everyone(t).includes(actor) || admin) && typeof a.done === "boolean", "Join this job first");
      check(status(t) !== "Blocked" || !a.done || admin, "Resolve blocker first");
      for (const st of t.steps) {
        st.done = a.done;
        if (a.done) delete st.problem;
        if (a.done) st.rejectedBy = (st.rejectedBy || []).filter((n) => n !== actor);
      }
      detail = a.done ? "All done" : "All cleared";
      break;
    case "supervisorStatus": {
      check(t && (a.state === null || taskStatuses.includes(a.state)), "Choose a task status");
      check(!a.worker || (a.state === "Completed" && s.staff.includes(a.worker)), "Choose a current worker");
      if (a.state === null) {
        if (!t.statusOverride) return s;
        delete t.statusOverride;
        detail = "Restored automatic status";
      } else {
        const reason = a.state === "Blocked" && a.reason ? str(a.reason, 500) : "";
        const worker = a.worker || "";
        if (t.statusOverride?.state === a.state && t.statusOverride.worker === worker &&
            t.statusOverride.reason === reason) return s;
        t.statusOverride = { state: a.state, actor, worker, reason };
        detail = "Set " + a.state;
      }
      break;
    }
    case "dispatch":
      check(
        t && Array.isArray(a.crew) && a.crew.every((x) => s.staff.includes(x)),
        "Invalid assignment",
      );
      // A past one-day task stays on its own date as history.
      check(!t.oneDay || t.when >= today || a.when === t.when,
        "Past one-day tasks stay in history. Use Schedule again instead.");
      if (t.oneDay) {
        t.crew = [...new Set(a.crew)];
        t.when = date(a.when);
      } else {
        const when = date(a.when);
        check(when >= today, "Pick today or a later day. Past days stay as they were.");
        setDay(t, when, a.crew, today);
        if (a.rework && a.crew.length && status(t) === "Completed") reopen(t, a.rework, actor, when, fileOf(a.reworkFile));
        if (idle(t)) removeTask(s, t);
      }
      break;
    case "rework": {
      // Supervisor reopens a completed job (or every completed job under a row) for a fix.
      check(String(a.note || "").trim(), "Say what needs fixing");
      const list = t ? [t] : scopeSlots(s, checkScope(a)).map((x) => slotFind(s, x)).filter(Boolean);
      const done = list.filter((x) => status(x) === "Completed");
      check(done.length, "Nothing completed here to reopen");
      const file = fileOf(a.file);
      for (const x of done) reopen(x, a.note, actor, today, file);
      detail = a.note;
      break;
    }
    case "addNote": {
      // Notes on a job, from the supervisor or anyone on the job. Shown on the
      // worker's list and in the supervisor table.
      let x = t;
      if (!x) {
        check(admin, "Supervisor access required");
        const scope = checkScope(a);
        check(scope.category && (scope.unit || isFloorCategory(scope.category)), "Choose one job");
        x = slotTask(s, scopeSlots(s, scope)[0] || {}, today);
        check(x, "Nothing to note here");
      }
      check(admin || everyone(x).includes(actor), "Join this job first");
      const text = String(a.text || "").trim();
      const file = fileOf(a.file);
      check(text || file, "Write a note or attach a file first");
      // sup: written with supervisor controls unlocked (shown straight on workers' lists that day).
      x.notes = [...(x.notes || []), { text: text ? str(text, 300) : "", by: actor, on: today, ...(file ? { file } : {}), ...(admin ? { sup: true } : {}) }].slice(-50);
      id = x.id;
      detail = text;
      break;
    }
    case "noteRemove": {
      const n = t?.notes?.[a.index];
      check(n, "Note not found");
      check(admin || n.by === actor, "Only the person who wrote it or a supervisor can remove it");
      t.notes.splice(a.index, 1);
      break;
    }
    case "itemProblem": {
      // "Problem" on one item: that item can't be done (reason, details, photo).
      check(t && (everyone(t).includes(actor) || admin) && t.steps[a.index], "Join this job first");
      check(!a.photo || /^(photo|doc)-[a-f0-9-]{36}\.(jpg|png)$/.test(a.photo), "Invalid photo");
      check(String(a.note || "").trim(), "Say what the problem is");
      t.steps[a.index].problem = { note: str(a.note, 300), photo: a.photo || "", by: actor, on: today };
      detail = t.steps[a.index].label + ": " + a.note;
      break;
    }
    case "itemClear":
      check(t && (everyone(t).includes(actor) || admin) && t.steps[a.index], "Join this job first");
      delete t.steps[a.index].problem;
      detail = t.steps[a.index].label;
      break;
    case "noteEdit": {
      // Notes can be changed by the person who wrote them or a supervisor.
      const n = t?.notes?.[a.index];
      check(n, "Note not found");
      check(admin || n.by === actor, "Only the person who wrote it or a supervisor can change it");
      const text = String(a.text ?? "").trim();
      check(text || n.file, "Write a note first");
      n.text = str(text, 300);
      n.edited = today;
      detail = text;
      break;
    }
    case "fixDone":
      // Someone on the job (or the supervisor) says the fix is done.
      check(t?.rework, "No fix open on this job");
      check(everyone(t).includes(actor) || admin, "Join this job first");
      t.fixed = { ...t.rework, done: today, doneBy: actor };
      // Every finished fix is kept, so a job fixed twice shows "Fixed ×2".
      t.fixes = [...(t.fixes || []), t.fixed];
      delete t.rework;
      detail = t.fixed.note;
      break;
    case "taskRemove":
      check(t, "Task not found");
      removeTask(s, t);
      detail = t.title;
      break;
    case "sectionDue": {
      // One due date for a whole section (every trade), e.g. Level 6 · Section A.
      check(floors.includes(String(a.floor)) && sections[a.section], "Invalid section");
      const key = a.floor + "/" + a.section;
      s.sectionDue ??= {};
      if (a.due) s.sectionDue[key] = date(a.due);
      else delete s.sectionDue[key];
      detail = "Level " + a.floor + " · Section " + a.section + (a.due ? " due " + s.sectionDue[key] : " due date cleared");
      break;
    }
    case "taskMeta": {
      // Due date and note on a job (creates the job record if the unit has none yet).
      let x = t;
      if (!x) {
        const scope = checkScope(a);
        check(scope.category && (scope.unit || isFloorCategory(scope.category)), "Choose one job");
        x = slotTask(s, scopeSlots(s, scope)[0] || {}, today);
        check(x, "Nothing to note here");
      }
      // Only the fields sent are changed, so saving a note keeps the due date.
      if ("due" in a) a.due ? (x.due = date(a.due)) : delete x.due;
      if ("note" in a) a.note && String(a.note).trim() ? (x.note = str(a.note, 300)) : delete x.note;
      id = x.id;
      detail = [x.due, x.note].filter(Boolean).join(" · ");
      break;
    }
    case "oneDay": {
      check(floors.includes(String(a.floor)) && sections[a.section], "Invalid scope");
      const crew = Array.isArray(a.crew) ? [...new Set(a.crew)] : [];
      check(crew.length && crew.every((n) => s.staff.includes(n)), "Choose at least one person");
      const when = date(a.when);
      check(when >= today, "Past dates are not allowed. Pick today or a later day.");
      check(!fixedName(a.title), "That is a fixed category. Use its row in the table instead.");
      const n = task("", "One-day task", "One-day tasks", str(a.title, 80), ["Complete"], when, crew);
      n.oneDay = true;
      n.ref = "OD-" + (s.seq = (s.seq || 0) + 1);
      if (a.due) n.due = date(a.due);
      // A copy keeps the original's notes, so whoever does it next sees them.
      const from = a.copyOf ? s.tasks.find((x) => x.id === a.copyOf) : null;
      n.notes = [...(from?.notes || []).map((x) => ({ ...x }))];
      if (a.note && String(a.note).trim()) n.notes.push({ text: str(a.note, 300), by: actor, on: today, sup: true });
      if (!n.notes.length) delete n.notes;
      n.floor = String(a.floor);
      n.section = a.section;
      n.location = "Level " + n.floor + " · Section " + n.section;
      id = n.id;
      detail = n.title;
      s.tasks.push(n);
      break;
    }
    case "oneDayEdit": {
      check(t?.oneDay, "Task not found");
      const crew = Array.isArray(a.crew) ? [...new Set(a.crew)] : t.crew;
      check(crew.length && crew.every((n) => s.staff.includes(n)), "Choose at least one person");
      const when = a.when ? date(a.when) : t.when;
      // A past day's task keeps its date so that day's history stays true.
      check(when === t.when || t.when >= today, "Past one-day tasks keep their date. Use Schedule again instead.");
      check(!fixedName(a.title ?? t.title), "That is a fixed category. Use its row in the table instead.");
      t.title = str(a.title ?? t.title, 80);
      t.crew = crew;
      t.when = when;
      if ("due" in a) a.due ? (t.due = date(a.due)) : delete t.due;
      if ("note" in a) a.note && String(a.note).trim() ? (t.note = str(a.note, 300)) : delete t.note;
      detail = t.title;
      break;
    }
    case "oneDayRemove": {
      check(t?.oneDay, "Task not found");
      s.tasks = s.tasks.filter((x) => x !== t);
      if (s.reportHistory) delete s.reportHistory[t.id];
      detail = t.title;
      break;
    }
    case "join":
      check(t, "Missing task");
      check(!t.oneDay || t.when === today, "This one-day task is not for today");
      if (t.oneDay) {
        if (!t.crew.includes(actor)) t.crew.push(actor);
      } else setDay(t, today, [...crewOn(t, today), actor], today);
      break;
    case "leave":
      check(t, "Missing task");
      if (t.days) setDay(t, today, crewOn(t, today).filter((x) => x !== actor), today);
      t.crew = t.crew.filter((x) => x !== actor);
      break;
    case "step":
      check(
        (t && (everyone(t).includes(actor) || admin)) &&
          t.steps[a.index] &&
          typeof a.done === "boolean",
        "Join this job first",
      );
      check(status(t) !== "Blocked" || !a.done || admin, "Resolve blocker first");
      t.steps[a.index].done = a.done;
      if (a.done) delete t.steps[a.index].problem;
      // Ticking an item means this person is working on it again.
      if (a.done)
        t.steps[a.index].rejectedBy = (t.steps[a.index].rejectedBy || []).filter((n) => n !== actor);
      detail = t.steps[a.index].label;
      break;
    case "reject":
      check(
        t && everyone(t).includes(actor) &&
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
      check(t && (everyone(t).includes(actor) || admin), "Join this job first");
      // "Can't do": the job stops (Blocked) with a reason, optional photo, who and when.
      check(!a.photo || /^(photo|doc)-[a-f0-9-]{36}\.(jpg|png)$/.test(a.photo), "Invalid photo");
      t.block =
        a.op === "block"
          ? { note: str(a.note || "Needs review"), photo: a.photo || "", by: actor, on: today }
          : null;
      detail = t.block?.note || "";
      break;
    case "draft": {
      check(Array.isArray(a.rows) && a.rows.length <= 250, "Maximum 250 rows");
      const rows = a.rows.map((r) => ({
        unit: unit(r.unit),
        category: unitCategories.includes(RENAMED[r.category] || r.category)
          ? RENAMED[r.category] || r.category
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
    index: a.op === "step" ? a.index : undefined,
    done: a.op === "step" ? a.done : undefined,
    state: a.op === "supervisorStatus" ? a.state : undefined,
    worker: a.op === "supervisorStatus" && a.worker ? a.worker : undefined,
  });
  return s;
}
// Daily report. What was done on a day is worked out from the saved history:
// items ticked by the end of the day that were not ticked the day before, and
// jobs that became Completed that day — however they were ticked (one item, All,
// or a supervisor status).
// The daily report as one text: the work done (to send) then the follow-up list.
export function report(s, on = day(new Date(), s.tz)) {
  const { done, followUp } = reportParts(s, on);
  return done + (followUp ? "\n\n" + followUp : "");
}
// The daily report in two parts:
// done — date, site, people, work done that day and Site Cleaning & Maintenance (copied and shared);
// followUp — Blocked, Not finished, Due in the next 7 days and By person (for the supervisor).
export function reportParts(s, on = day(new Date(), s.tz)) {
  const prevDay = shiftDay(on, -1);
  const groups = new Map();
  const names = new Set();
  const unfinished = [], blocked = [], due = [];
  const people = new Map();
  const where = (t) => [t.unit && "Unit " + t.unit, t.location].filter(Boolean).join(", ");
  const label = (t) => (t.oneDay ? t.title : t.title + (where(t) ? " (" + where(t) + ")" : ""));
  const list = (xs) => (xs.length ? " · " + xs.join(", ") : "");
  const doers = doersOn(s, on);
  for (const task of s.tasks) {
    const facts = factsAt(s, task, on);
    if (!facts) continue;
    // Credit the people assigned that day, plus anyone who actually did the work that day
    // (e.g. finishing a job assigned on an earlier day).
    const crew = [...new Set([...crewAt(s, task, on), ...(doers.get(task.id) || [])])];
    for (const name of crew) names.add(name);
    const doneN = facts.checked.filter(Boolean).length, total = facts.checked.length;
    const before = factsAt(s, task, prevDay);
    const newly = task.steps.filter((step, i) => facts.checked[i] && !before?.checked[i]);
    // A fix finished that day counts as completed work too.
    const fixed = task.fixed?.done === on && facts.state === "Completed";
    // Finished again today after being reopened (e.g. marked done by mistake, then redone).
    const redone = facts.state === "Completed" && before?.state === "Completed" && finishedOn(s, task, on);
    const full = facts.state !== "Blocked" && ((facts.state === "Completed" && before?.state !== "Completed") || fixed || redone);
    for (const name of crew) {
      const p = people.get(name) || { jobs: 0, finished: 0, ticked: 0 };
      p.jobs++;
      p.finished += full ? 1 : 0;
      // A job set to Completed counts all its items, even if they weren't ticked one by one.
      p.ticked += facts.state === "Blocked" ? 0 : full ? Math.max(newly.length, total) : newly.length;
      people.set(name, p);
    }
    // A job's own due date (older jobs, one-day tasks). Section due dates are listed once per section below.
    if (task.due && task.due <= shiftDay(on, 7) && task.due >= on && facts.state !== "Completed")
      due.push("- " + label(task) + " · due " + formatSiteDay(task.due) + list(everyone(task)));
    for (const pr of itemProblems(task))
      if (crew.length && pr.on <= on) blocked.push("- " + label(task) + " — " + pr.label + ": " + pr.note + list([pr.by]));
    if (facts.state === "Blocked") {
      if (crew.length) blocked.push("- " + label(task) + " — " + (task.block?.note || task.statusOverride?.reason || "No reason given") + list(crew));
      continue;
    }
    if (!full && !newly.length) {
      if (crew.length && facts.state !== "Completed")
        unfinished.push("- " + label(task) + " — " + doneN + " of " + total + " item" + (total === 1 ? "" : "s") + list(crew));
      continue;
    }
    // One short line per job: "Unit 505: bedroom ×2, bathroom, bypass ×2" (whole job if finished, else today's items).
    const what = shortItems((full ? task.steps : newly).map((x) => x.label));
    const fixNote = fixed && before?.state === "Completed" ? " (fix: " + task.fixed.note + ")" : "";
    // A one-day task is listed under its own title, e.g. "3. Clean hallway / - Level 6 · Section A".
    const group = task.oneDay ? task.title : task.category || task.kind;
    if (!groups.has(group)) groups.set(group, []);
    // Names are only listed under On-site personnel, not on each line of work done.
    if (task.oneDay) groups.get(group).push("- " + (where(task) || "Done"));
    else groups.get(group).push("- " + (where(task) || task.title) + (what ? ": " + what : "") + (full ? "" : " (partly)") + fixNote);
    if (!full && crew.length)
      unfinished.push("- " + label(task) + " — " + doneN + " of " + total + " item" + (total === 1 ? "" : "s") + list(crew));
  }
  const upkeep = [...upkeepOf(s), ...(s.upkeepNotes?.[on] || []).map((n) => n.text)];
  // Section due dates in the next 7 days, with how many of its jobs are not done yet.
  const jobsNow = Object.keys(s.sectionDue || {}).length ? siteJobs(s, on) : [];
  for (const [key, d] of Object.entries(s.sectionDue || {}).sort((a, b) => a[1].localeCompare(b[1]))) {
    if (d < on || d > shiftDay(on, 7)) continue;
    const [fl, sec] = key.split("/");
    const left = jobsNow.filter((x) => x.floor === fl && x.section === sec && !x.t?.due && x.state !== "Completed").length;
    if (left) due.push("- Level " + fl + " · Section " + sec + " · due " + formatSiteDay(d) + " · " + left + " job" + (left === 1 ? "" : "s") + " not done");
  }
  let n = groups.size;
  const sectionOf = (title, lines) => (lines.length ? ["", ++n + ". " + title, ...lines] : []);
  const done = [
    "Daily Site Progress Report",
    "Date: " + formatSiteDay(on),
    "Site: " + s.name,
    "On-site personnel: " + ([...names].join(", ") || "None recorded"),
    ...[...groups].flatMap(([group, items], i) => ["", (i + 1) + ". " + group, ...items]),
    ...(!groups.size ? ["", "No completed work recorded."] : []),
    ...sectionOf("Site Cleaning & Maintenance", upkeep.map((x) => "- " + x)),
  ].join("\n");
  n = 0;
  const follow = [
    ...sectionOf("Blocked", blocked),
    ...sectionOf("Not finished", unfinished),
    ...sectionOf("Due in the next 7 days", due),
    ...sectionOf("By person", [...people].map(([name, p]) =>
      "- " + name + ": " + p.jobs + " job" + (p.jobs === 1 ? "" : "s") + " · " + p.finished + " finished · " + p.ticked + " item" + (p.ticked === 1 ? "" : "s") + " done today")),
  ];
  const followUp = follow.length ? ["Follow-up · " + formatSiteDay(on), ...follow].join("\n") : "";
  return { done, followUp };
}

// Was the job (re)completed on this day? Uses the recorded done days, or for older data the
// day's events: it was un-done (unticked, cleared, reopened, status changed) and then done again.
function finishedOn(s, task, on) {
  if (s.doneDays?.[task.id]?.includes(on)) return true;
  const evs = (s.events || []).filter((e) => e.day === on && e.id === task.id);
  const undone = evs.findIndex((e) => (e.op === "step" && !e.done) || (e.op === "allSteps" && e.detail === "All cleared") ||
    e.op === "setSteps" || e.op === "rework" || (e.op === "supervisorStatus" && e.state !== "Completed"));
  if (undone < 0) return false;
  return evs.slice(undone + 1).some((e) => (e.op === "step" && e.done) || (e.op === "allSteps" && e.detail === "All done") ||
    e.op === "fixDone" || (e.op === "supervisorStatus" && e.state === "Completed"));
}
// Checklist items in one or two words each, counted: "bedroom ×2, bathroom, bypass ×2".
// Hardware pieces on the same door count once; numbers are dropped.
const SHORT = [
  [/^Entry door closer/, "closer"], [/^Patio door sill/, "patio sill"], [/^Sill\b/, "sill"],
  [/bedroom door/i, "bedroom"], [/^Bathroom door/, "bathroom"], [/laundry/i, "laundry"], [/^Bypass closet door/, "bypass"],
  [/^Bypass door/, "bypass"], [/^Pocket door/, "pocket"], [/^Patio door/, "patio"], [/^Den door/, "den"],
  [/^Glass sliding door/, "glass sliding"], [/^Entry door/, "entry"], [/^Closet/i, "closet"], [/^Metal door/, "metal door"],
];
export function shortItems(labels) {
  const seen = new Set(), counts = new Map();
  for (const label of labels) {
    // "Deadbolt · Patio door" → the door; "Towel bar · Bath 2" → the item.
    const [a, b] = label.split(" · ");
    const bath = b && /^Bath \d/.test(b);
    const key = bath ? label : b || a; // a door counts once however many hardware pieces it has
    const name = bath ? a : b || a;
    if (seen.has(key)) continue;
    seen.add(key);
    const word = (SHORT.find(([re]) => re.test(name))?.[1] || name.replace(/ \d+$/, "")).toLowerCase();
    counts.set(word, (counts.get(word) || 0) + 1);
  }
  return [...counts].map(([w, n]) => w + (n > 1 ? " ×" + n : "")).join(", ");
}
// Who did work on each job on a day (ticked items, All done, finished a fix, or was
// named when the supervisor set the status). Map of task id → Set of names.
function doersOn(s, on) {
  const out = new Map();
  for (const e of s.events || []) {
    if (e.day !== on || !e.id) continue;
    const who = e.op === "supervisorStatus" ? e.worker : (e.op === "step" && e.done) || (e.op === "allSteps" && e.detail === "All done") || e.op === "fixDone" ? e.actor : "";
    if (!who) continue;
    if (!out.has(e.id)) out.set(e.id, new Set());
    out.get(e.id).add(who);
  }
  return out;
}
// A task's report facts as they stood at the end of a site day.
// Null means the task did not exist yet.
export function factsAt(s, task, on) {
  const revisions = s.reportHistory?.[task.id] || {};
  const next = Object.keys(revisions).filter((date) => date > on).sort()[0];
  return next ? revisions[next] : reportFacts(task);
}
// One person's work list for a past or present site day: what was assigned
// to them that day and which steps they ticked off that day.
export function workOn(s, who, on) {
  const ticked = new Map();
  for (const e of s.events) {
    if (e.day !== on || e.actor !== who || e.op !== "step" || e.index === undefined) continue;
    if (!ticked.has(e.id)) ticked.set(e.id, new Set());
    if (e.done) ticked.get(e.id).add(e.index);
    else ticked.get(e.id).delete(e.index);
  }
  const out = [];
  for (const task of s.tasks) {
    const facts = factsAt(s, task, on);
    if (!facts) continue;
    const assigned = crewAt(s, task, on).includes(who);
    const mine = [...(ticked.get(task.id) || [])].filter((i) => facts.checked[i]);
    if (!assigned && !mine.length) continue;
    out.push({ task, facts, assigned, carried: false, ticked: mine, crew: crewAt(s, task, on) });
  }
  return out;
}

// Who is assigned what on a day. Past days use the saved history;
// today includes unfinished work carried over; future days show what is dated then.
export function assignedOn(s, on, today = day(new Date(), s.tz)) {
  const people = Object.fromEntries(s.staff.map((n) => [n, []]));
  for (const task of s.tasks) {
    const crew = crewAt(s, task, on);
    if (!crew.length) continue;
    const state = on < today ? factsAt(s, task, on)?.state || status(task) : status(task);
    const item = { task, state, carried: false };
    for (const name of crew) (people[name] ??= []).push(item);
  }
  return { people, open: [] };
}

// The input is already a site-local calendar date. UTC arithmetic keeps the
// date stable across DST transitions and browser time zones.
export function shiftDay(on, offset) {
  const value = new Date(on + "T12:00Z");
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}
export function formatSiteDay(on) {
  // Short weekday, no year: "Fri, Dec 4".
  return new Intl.DateTimeFormat("en", {
    weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
  }).format(new Date(on + "T12:00Z"));
}
