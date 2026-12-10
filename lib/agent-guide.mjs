// Full guide to SiteTrack for AI agents. Shown at /agent-guide (page) and
// /agent-guide.md (plain text). Category and level names come from the app.
// Keep this in step with the app when features change (see AGENTS.md).
import { unitCategories, floorCategories, floors, sections, taskStatuses } from "./site.mjs";

export const agentGuideTitle = "SiteTrack guide for AI agents";
export const agentGuideIntro =
  "SiteTrack is a phone app for a building finishing crew. The supervisor assigns each day's work by unit, section and level; workers see their jobs for the day and tick items off; the app keeps the history and writes the daily report. Read the assigning rules (/agent-rules) too: they say what you may and may not do.";

const units = Object.entries(sections).map(([s, xs]) => s + " = units ending " + xs.join(", ")).join("; ");

export const agentGuide = [
  {
    title: "Signing in",
    points: [
      "Open the site and tap your name on \"Who are you?\". There is no password per person.",
      "Language: the app shows Simplified Chinese on phones set to Chinese and English otherwise. The 中文 / EN button in the top bar switches; the choice is remembered on that phone. Button names in this guide are the English ones. The daily report and what people type are never translated.",
      "Supervisor work needs Supervisor controls unlocked: menu → Supervisor controls → enter the supervisor key → Unlock controls. Lock when done. The lock survives a reload and resets on Log me out.",
    ],
  },
  {
    title: "Pages (menu ☰ at the top left)",
    points: [
      "My jobs for today: the signed-in person's jobs for one day. ← → change the day (past = what happened, future = what is planned, view only).",
      "Site overview: the whole site in one place. Tap a number (Not started, Unassigned, Assigned, In progress, Blocked, Fix needed, Completed, Fixed) to list those jobs; tap a level row, or the Level, Trade and Person buttons, to narrow it (Clear all filters resets). With Supervisor controls unlocked, each job has Items (tick or untick its checklist, e.g. items someone missed) and Status buttons.",
      "Site status was removed; Site overview replaces it (old #board links open the overview). The full level → section → trade → unit table is in Supervisor controls → Assign work.",
      "Trade schedules: at the top of Site overview, Overdue and Due soon (ends within 2 days) schedules are listed as short lines, e.g. \"6/A/B/Door casing - Dec 4\" = Level 6, Sections A and B, Door casing, ended Dec 4. Schedules whose jobs are all done are left out. See all schedules (N) opens the full list. Nothing shows when there are no schedules.",
      "Materials and room type: counts of doors, sills, hardware and metal doors; unit types; bathroom hardware.",
      "Changing a unit type's doors, sills or bathrooms (or the bathroom hardware list) updates the checklists of that type's unfinished jobs straight away; items with the same name keep their tick. Finished jobs and hand-made checklists are left as they were. The same check runs whenever the site loads, so changes to the built-in room types also reach unfinished jobs.",
      "Every checklist has one item per door and per piece of hardware, numbered when there's more than one: Door casing \"Bathroom door 1\", \"Bathroom door 2\"; Door hardware \"Deadbolt · Patio door\", \"Passage lock · Patio door\", \"Dummy handle 1 · Double swing door (laundry)\"; Bathroom hardware \"Towel bar · Bath 2\". Older combined or \"×2\" items are split automatically on unfinished jobs, keeping ticks.",
      "Which units have which doors (same on every level): Patio door in units ending 02–05 and 11–16 (10 units); Pocket door in 01 and 06–10 (6 units); Glass sliding door in 02, 03 and 11 (3 units). The glass sliding door is for the den in 02, 03 and 11 (those units also have a master bedroom); it slides, has its own category and no lock in Door hardware. Unit 05 has a master bedroom, a second bedroom and a den with a swing Den door (passage lock), no glass door. Units 04 and 15 have 3 bedrooms. Units 04 and 12 have a double swing laundry door. A1 studios (01, 06–10) have one pocket (sliding) door and no bedroom swing door.",
      "Window sill jobs: every window has a sill, and so does the patio sliding door (added automatically as \"Patio door sill\"). On the Materials page, Window sills counts windows only.",
      "Locks: every bathroom door and the master bedroom door get a privacy lock (in a one-bedroom unit its bedroom is the master); every other bedroom door gets a passage lock; pocket doors get a pocket privacy lock.",
      "Who is doing what today: each person's jobs for today. Same count as the supervisor's Daily assign summary.",
      "Send today's report: the daily report text, with ← → for other days, Copy report and Share. Cleaning notes are added here.",
      "Supervisor controls: the assigning table and all settings (needs the supervisor key).",
    ],
  },
  {
    title: "How the site is organised",
    points: [
      "Levels: " + floors.join(", ") + ". The app says Level (Lv), never Floor.",
      "Sections A–D on each level: " + units + ". Unit number = level + ending, e.g. 612 is Level 6, Section A.",
      "Unit trades (fixed categories), one job per unit and trade: " + unitCategories.join(", ") + ". A unit only lists the trades its unit type has (e.g. Pocket doors only where there is a pocket door). Door installation = interior swing doors only.",
      "Metal doors are per level, no section, in \"Common areas · metal doors\": " + floorCategories.join(", ") + ". One job per level and trade, one item per metal door.",
      "One-day tasks: extra work that fits no trade (cleaning, moving stock, touch-ups). They belong to one level + section and one date.",
    ],
  },
  {
    title: "Jobs, items and status",
    points: [
      "A job is one unit's trade (or one level's metal trade, or a one-day task). Its checklist items are the doors, sills, rooms or hardware sets.",
      "Jobs are named by their trade (or one-day task name) and unit or level, e.g. Door hardware · Unit 612. The screens show no job codes; use these names when reporting.",
      "Statuses: " + taskStatuses.join(", ") + ". Automatic (default): Unassigned → Assigned (someone on it) → In progress (some items ticked) → Completed (all ticked). Blocked when someone reports a blocker. A supervisor can set a status by hand; Automatic hands it back to the checklist.",
      "Several people can share one job. Finish is finish: when one person ticks it done, it is done for everyone on it.",
      "Counts are always labelled: \"3 of 4 jobs done\", \"9 of 42 items\".",
    ],
  },
  {
    title: "Daily assigning (the core rule)",
    points: [
      "Work is assigned per day. A job shows on a person's list only on the days it is assigned to them. Nothing carries over: unfinished work must be assigned again for the next day.",
      "Each day has its own record, so planning tomorrow never changes today. Past days can't be changed; their history stays.",
      "Future days can be assigned any time (Today, Tomorrow, the next weekdays, or any date).",
      "Schedule dates on trades (\"Schedule: …\") are planning ranges only. They don't put anyone on a day's plan; Assign does.",
    ],
  },
  {
    title: "Supervisor table (Supervisor controls → Assign work)",
    points: [
      "← → above the table choose the day the table works on (default today). Below it, the Daily assign summary lists each person working that day, one line per section, with done counts. Tap a line to see its jobs; Items ticks or unticks a job's checklist and Status changes its status, right there.",
      "Find box: type a unit (607), level, trade, person or job name to narrow the table. Expand all / Collapse all open or close every row.",
      "Level, Section and trade rows have Assign and Status buttons that change every job under that row at once.",
      "Unit rows (and each level's metal trade rows) show who is on the job that day, status and item count, due date, blocker reason, fix needed and the latest note. They have a notes icon and a ⋮ menu: Assign, Status, Mark all done / Mark not done, Reopen for fix (when completed), Remove job record. Section rows have Assign, Status and Due date.",
      "Open a unit row to see its items. The supervisor can tick or untick any item with the tick box.",
      "The pencil next to \"Schedule:\" sets a trade's planning dates.",
    ],
  },
  {
    title: "Assign pop-up (any row's Assign)",
    points: [
      "1. Pick the work day first (quick buttons or the date field). Past dates are refused.",
      "2. The ticks now show who is on these jobs that day: ✓ on all, – on some, empty on none.",
      "3. Tick people to put them on every job here for that day; untick to take them off that day. Leave – as it is unless told otherwise.",
      "4. Save. Saving always writes that day, even with no change.",
      "If a ticked person already has the same work that day (e.g. a one-day task naming the same unit), the app asks \"Already assigned … Assign anyway?\". Different people on one job never trigger this.",
      "If some of the jobs are already completed, the app asks whether to Reopen for fix (write what needs fixing) or Assign only.",
      "Taking the last person off a job that nobody has started removes its empty record, so totals go back.",
    ],
  },
  {
    title: "Status pop-up (any row's Status)",
    points: [
      "Shows how many jobs are in each status now. Pick one status to set every job under the row, or Automatic to let the checklist decide again. Blocked can take a reason.",
    ],
  },
  {
    title: "One-day tasks",
    points: [
      "In a section, tap + Add one-day task: task name (short, max 80 characters, can't be a trade name), date (today or later), people, optional due date and a first note. Save explains what is missing if it's greyed out.",
      "They appear on that date only, on the table and on the people's lists.",
      "⋮ menu: Edit, Copy to another date (makes a copy; the original stays; notes go with the copy), Mark done / Mark not done, Status, Reopen for fix (when completed), Remove (asks first).",
      "Edit changes only the name, date, people and due date (Cancel / Save). It has no delete button. A past day's task keeps its date; use Copy to another date instead.",
      "To delete a one-day task: its ⋮ menu → Remove (red) → confirm. This is the only way. It deletes the task, its notes and its history, so it also disappears from past daily reports. Only remove a task that was made by mistake; to change it, use Edit.",
    ],
  },
  {
    title: "Notes",
    points: [
      "A note can carry a photo or a PDF (e.g. the site's deficiency list): in the notes pop-up tap Add photo or PDF. Supervisors also have ⋮ → Notes, photos & PDFs. Photos show as thumbnails (tap to open), PDFs as a link. Up to 4 MB; phone photos are shrunk automatically.",
      "Every job has a notes icon (with a count). Tap it to read all notes and add one. The supervisor and anyone on the job can add notes; people can edit or delete their own (the supervisor any); delete asks first.",
      "Notes stay with the job across days, so whoever works on it later sees them.",
      "On the worker's job card, all the job's notes show in a blue Notes box without tapping, each with who wrote it, the date and its photo or PDF. The supervisor's notes have a darker outline. The Add note and files link at the top right of the box opens the notes pop-up to add, edit or delete notes. A job with no notes has the Add note and files button inside the open card instead.",
    ],
  },
  {
    title: "Fixes on completed work",
    points: [
      "Reopen for fix can include the deficiency list or a photo; the fix and its file are also added to the job's notes.",
      "Reopen for fix (from Assign or the ⋮ menu) needs a short description. The job shows \"Fix needed: …\", stays In progress, and keeps its ticks.",
      "Each finished fix is counted: the job shows \"Fixed ×2\" (with the last date) and the Site overview has a Fixed filter.",
      "Someone on the job taps Fix done when finished. The fix appears in that day's report; the original completion day stays in the history.",
    ],
  },
  {
    title: "Due dates",
    points: [
      "Due dates are set per section, for every trade in it: in Supervisor controls → Assign work, tap Due date on the section row (e.g. Level 6 · Section A), pick a day and Save. Clear due date removes it. Unit rows have no Due date of their own any more.",
      "A one-day task can still have its own due date in its form. Older jobs that already had their own due date keep it.",
      "The section's due date shows on every worker card in that section and in the Daily assign summary; overdue shows red. The daily report's follow-up card lists each section due in the next 7 days with how many of its jobs are not done.",
    ],
  },
  {
    title: "Workers: My jobs for today",
    points: [
      "At the top: my progress today (jobs done and a bar for items ticked).",
      "Each card shows the trade, its items, status, item count, due date, a note count, any fix needed and all its notes (with photos and PDFs) in a blue box. Tap a card to open it.",
      "Open a card to see its items; above the checklist is a big ✓ All done button that finishes the whole job in one tap. It then shows ✓ Completed with Undo (puts back what was ticked before). A reopened job shows ✓ Fix done instead.",
      "Inside the card: tick items one by one when only part of the job is done.",
      "Map: unit job cards in My jobs (today and past days) have a small Map button under the unit number. It opens a simple floor plan of that level with the unit in red. Every unit is labelled number + section (e.g. 615A), with the stairs, elevator, corridors and the N/S/E/W sides. Jobs with a level and section but no unit (e.g. a one-day task on Lv 6 /A) also get Map, showing the whole section in red. All levels share the same layout (lib/floorplan.mjs); jobs with no unit and no section have no Map button.",
      "Problem: each item in an open card has a small Problem link. It opens the same pop-up as Can't do all but marks only that item (red, with the reason); the rest of the job can go ahead. Ticking the item done, or Clear, removes the problem. The supervisor sees it in the table, the overview (as Blocked) and the report.",
      "Can't do all: when the whole job can't go ahead, the worker taps the Can't do all link (right of All done), picks a reason (Waiting for material, Area not ready, Other trade not finished, Damaged or wrong item, Other), adds details or a photo, and sends. The job turns Blocked and shows a red \"Can't do\" banner on the card, in the supervisor table (with a Clear button), the daily summary, the Site overview and the report. When it can go ahead, the worker taps Can do it now or the supervisor taps Clear.",
      "Notes button: read and add notes. Fix done: finish a reopened job.",
    ],
  },
  {
    title: "Daily report (Send today's report)",
    points: [
      "A job that was marked done before (e.g. by mistake), then undone or reopened and finished again on a day, counts as work done that day.",
      "The Report page has two cards. Card 1, Work done & cleaning (the report to send): date, site, on-site personnel, completed work by trade, one short line per job such as \"- Unit 505: bedroom ×2, bathroom, bypass ×2\" (each door or item in one word, counted; hardware pieces on the same door count once; \"(partly)\" when only some items were done that day; no names on the work lines, people are only listed under On-site personnel) and Site Cleaning & Maintenance. Copy report and Share send only this card.",
      "Card 2, Blocked, not finished & by person (for the supervisor to follow up, not copied or shared): Blocked (with reasons), Not finished (assigned that day, with item counts and people), Due in the next 7 days, and By person totals (jobs that day · jobs finished that day · items done that day; work is credited to the people assigned that day plus anyone who actually ticked it or was named when the supervisor set Completed). There is no Planned for section.",
      "Cleaning: the supervisor's everyday items (Supervisor controls → Daily log) print every day; one-off notes for a day are added on the report page.",
      "Copy report copies card 1's text; Share sends card 1 with the phone's share sheet.",
    ],
  },
  {
    title: "Settings (Supervisor controls) — don't change unless told to",
    points: [
      "Daily log · Site Cleaning & Maintenance, Project settings (name, deadline), Manage staff (add, rename, remove people), Plan review & task generation (draft and publish jobs from a plan), and on the Materials page: unit types, metal doors per level, bathroom hardware.",
    ],
  },
  {
    title: "Quick recipes",
    points: [
      "Put Ricky on Door hardware for Unit 612 tomorrow: Supervisor controls → Find \"612\" → under Door hardware, the Unit 612 row → ⋮ → Assign → Tomorrow → tick Ricky → Save.",
      "Put Ehsan on all Baseboard in Level 4 Section C today: open Level 4 → Section C → Baseboard row → Assign → Today → tick Ehsan → Save.",
      "Extra cleaning job: open the section → + Add one-day task → name, date, people → Save.",
      "Delete a one-day task made by mistake: its ⋮ → Remove → confirm (not in Edit).",
      "Daily report reads \"Jo: 1 job · 0 finished · 1 item done today\": Jo had 1 job, didn't finish it, but did 1 item that day. That item is listed in card 1's work done; the job is also under Not finished in card 2.",
      "Send someone back to fix finished work: unit row ⋮ → Assign → tick the person → Save → Reopen for fix → describe the fix.",
      "Leave a message for the crew: the job's notes icon → write → Add note.",
      "Check the day: the Daily assign summary under the table day, or Who is doing what today. Report back using the job names (trade + unit).",
    ],
  },
];

export function agentGuideMarkdown() {
  return [
    "# " + agentGuideTitle,
    "",
    agentGuideIntro,
    "",
    ...agentGuide.flatMap((g, i) => ["## " + (i + 1) + ". " + g.title, "", ...g.points.map((p) => (/^\d+\. /.test(p) ? p : "- " + p)), ""]),
    "Assigning rules: /agent-rules.md",
  ].join("\n");
}
