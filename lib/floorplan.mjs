// Simple floor plan, traced from the Level 6 drawing. Every level (1–6) has the
// same layout, so units are keyed by their last two digits ("01"–"16").
// Coordinates are in a 600 × 800 box (x, y, width, height). North is on the right.
import { section, sections } from "./site.mjs";

export const PLAN_BOX = { x: 40, y: 40, w: 565, h: 768 };

export const PLAN_UNITS = {
  "12": [60, 95, 150, 100],
  "13": [210, 70, 125, 125],
  "14": [335, 70, 120, 125],
  "15": [455, 70, 120, 160],
  "11": [70, 198, 135, 92],
  "10": [75, 290, 130, 68],
  "09": [75, 358, 130, 80],
  "08": [75, 438, 130, 75],
  "07": [75, 513, 130, 75],
  "06": [75, 588, 130, 62],
  "05": [70, 650, 160, 120],
  "16": [380, 230, 135, 110],
  "01": [235, 340, 140, 75],
  "02": [235, 415, 140, 95],
  "03": [235, 510, 140, 60],
  "04": [230, 612, 175, 158],
};

// Shared spaces drawn in grey (not units).
export const PLAN_OTHER = [
  { label: "Corridor", box: [205, 195, 250, 35] },
  { label: "", box: [205, 230, 30, 420] },
  { label: "Elev.", box: [235, 230, 55, 110] },
  { label: "Stair C", box: [290, 230, 90, 110] },
  { label: "Stair D", box: [235, 570, 75, 42] },
];

// Compass sides, from Ricky's notes on the drawing (N: 04 03 02, W: 15 14 13 12, S: 11 05).
export const PLAN_COMPASS = [
  { label: "W", x: 320, y: 58 },
  { label: "N", x: 588, y: 420 },
  { label: "S", x: 58, y: 420 },
  { label: "E", x: 400, y: 790 },
];

// "615" → { floor: 6, ending: "15", section: "A", label: "615A" }. Null if not a unit on the plan.
export function unitInfo(unit) {
  const u = String(unit || "").trim();
  const m = /^(\d)(\d\d)$/.exec(u);
  if (!m || !PLAN_UNITS[m[2]]) return null;
  return { floor: +m[1], ending: m[2], section: section(u), label: u + section(u) };
}

// Every unit on a level, ready to draw.
export function planUnits(floor) {
  return Object.entries(PLAN_UNITS).map(([ending, [x, y, w, h]]) => {
    const unit = floor + ending;
    return { unit, ending, label: unit + section(unit), x, y, w, h };
  });
}

// What a job's Map shows: one unit (e.g. 615 → 615A), or, when the job has a level and
// section but no unit, the whole section (e.g. Lv 6 /A → 612A 613A 614A 615A). Null if neither.
export function mapTarget(t) {
  const one = unitInfo(t?.unit);
  if (one) return { ...one, endings: [one.ending], title: "Unit " + one.label, sub: "Level " + one.floor + " · Section " + one.section, key: "Your unit in red" };
  const fl = String(t?.floor ?? "").replace(/^L/i, "");
  const sec = t?.section;
  if (!/^[1-6]$/.test(fl) || !sections[sec]) return null;
  const endings = sections[sec].filter((e) => PLAN_UNITS[e]);
  return {
    floor: +fl, section: sec, endings,
    label: "Section " + sec,
    title: "Section " + sec,
    sub: "Level " + fl + " · " + endings.map((e) => fl + e + sec).join(", "),
    key: "Your section in red",
  };
}
