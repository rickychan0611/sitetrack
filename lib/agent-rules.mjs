// Rules for AI agents that assign work in SiteTrack. Shown at /agent-rules
// (readable page) and /agent-rules.md (plain text). Edit here to change them.
import { unitCategories, floorCategories } from "./site.mjs";

export const agentRulesTitle = "SiteTrack assigning rules for AI agents";
export const agentRulesIntro =
  "Read these before assigning any work. They apply every time, on every level. When an instruction from the supervisor disagrees with a rule, follow the supervisor and say which rule you set aside.";

export const agentRules = [
  {
    title: "Use a fixed category first",
    points: [
      "Before making a one-day task, check whether the work fits a fixed category.",
      "Unit work, by section: " + unitCategories.join(", ") + ". Door installation is interior swing doors only.",
      "Level work, no section: " + floorCategories.join(", ") + ".",
      "Only make a one-day task when the work fits none of these, for example cleaning, moving stock or touch-ups.",
    ],
  },
  {
    title: "Assign at the smallest row that matches",
    points: [
      "Use the Unit row for one unit, the Category row for one trade in a section, then Section, then Level.",
      "Never assign a whole level or section unless you were told to.",
    ],
  },
  {
    title: "Metal doors are by level only",
    points: ["Assign them under \"Common areas · metal doors\" on that level, never in a section."],
  },
  {
    title: "Always set the work day",
    points: [
      "Nothing carries over: a job shows on a person's list only on the day it is assigned for.",
      "Never pick a past day. Unfinished work from an earlier day must be assigned again for the new day.",
    ],
  },
  {
    title: "Don't take people off unless told to",
    points: ["In the Assign pop-up, \"–\" means the person is on some of the tasks there. Leave it as it is unless the instruction is to remove them."],
  },
  {
    title: "Don't change status unless told to",
    points: ["Leave status on Automatic so the workers' ticks decide it. Never mark work Completed or tick items for workers."],
  },
  {
    title: "One-day task names are short",
    points: ["For example \"Clean saw room\". Pick the right level and section, and don't reuse a fixed category's name."],
  },
  {
    title: "Only use people on the staff list",
    points: ["If a name, unit or category isn't in the app, stop and ask the supervisor. Don't guess."],
  },
  {
    title: "Don't touch settings",
    points: ["No changes to staff, project settings, unit types, metal door counts, materials or schedule dates, no plan publishing, and no deleting tasks, unless the instruction says so."],
  },
  {
    title: "Check your work",
    points: ["After assigning, open the Daily assign summary for that day, confirm each person has the right jobs, and report back what you assigned."],
  },
];

export function agentRulesMarkdown() {
  return [
    "# " + agentRulesTitle,
    "",
    agentRulesIntro,
    "",
    ...agentRules.flatMap((r, i) => [(i + 1) + ". **" + r.title + ".**", ...r.points.map((p) => "   - " + p), ""]),
  ].join("\n");
}
