# SiteTrack

A mobile-first, single-project Next.js application. The local demo uses SQLite and private files under .local on the server. Phones connected to the same server share work and poll every four seconds. The production adapter uses Neon Postgres and private Vercel Blob. This release contains a fictional fixture and schematic only.

## Windows installation

Install Node.js 24 LTS including npm. Download finishing-installer-app.zip. In PowerShell, from the download directory, run the following for a NEW installation. The zip contains the top-level project folder.

~~~powershell
if (Test-Path 'G:\finishing-installer-app') { throw 'Inspect existing project before extracting.' }
Expand-Archive -LiteralPath '.\finishing-installer-app.zip' -DestinationPath 'G:\'
Set-Location 'G:\finishing-installer-app'
npm.cmd ci
npm.cmd test
npm.cmd run dev -- --hostname 127.0.0.1
~~~

Open http://127.0.0.1:3000. Select Alex. The Supervisor tab displays the local demo key. To verify the production build, stop dev with Ctrl+C, then run `npm.cmd run build` followed by `npm.cmd start -- --hostname 127.0.0.1`. Keep the credential-free demo on a trusted machine. To test the browser workflow, start a separate freshly extracted demo, set `$env:CHROME_PATH` to a local Chrome or Edge executable, set `$env:TEST_URL` to that demo URL, then run `node tests/browser.mjs` in a second shell. The browser test changes fixture state.

## First shift

Open Board to claim or join jobs. Open Today for the selected person's dated list. A person can change only their own participation, and only participants can change steps or blockers. Switch name changes attribution. Supervisors set the crew and date together under Assign work. The project access key opens a managed site once per device. Name selection is attribution, while the independent supervisor key unlocks management for an hour.

Today opens on the current day. Tap ← to look back at earlier days: each card shows what was assigned to you and how far it got by the end of that day. Tap → to come forward again (it stops at today).

Taps on checklists update the screen at once; saves are combined so fast or double taps send only the net change (about 0.7 s after the last tap, or when the app is hidden). The open page is kept in the address (#overview, #supervisor…), so a reload stays on it and Back works.

Language: Simplified Chinese or English, picked from the phone's language; the 中文 / EN button in the top bar switches and is remembered on that phone. The daily report text, notes and one-day task names stay as typed. Translations live in lib/i18n.mjs.

Site overview (menu): the whole site in one place with filter buttons per status, a per-level table, level/trade filters, and a Status button per job for supervisors. In the Daily assign summary, tap a line to change its jobs' status. Can't do (replaces Reject): workers stop a job with a reason and photo; it shows in red for the supervisor (Clear) until it can go ahead. Finished fixes are counted (Fixed ×2). Map: a small button under the unit number on a worker's job card opens the level's floor plan with that unit in red (or the whole section, for a section-only job) (units labelled like 615A; layout in lib/floorplan.mjs).

Notes: every job has a notes icon; a note can carry a photo or PDF (deficiency lists), shown as a thumbnail or link with its date. Supervisors and anyone on the job can add notes; they stay with the job across days and copies, and the supervisor's notes for today show straight on the worker's card. Completed work can be reopened for a fix (when assigning it again, or ⋮ → Reopen for fix): it shows "Fix needed" with the note and stays In progress until someone taps Fix done; earlier completion days stay in the history.

Assignments are kept per day: each job records who is on it for each date, so planning tomorrow never changes today, and past days stay as they were (past dates can't be assigned). Every job has a short ID (e.g. 612-DH, L6-MC, OD-12), an optional due date and an optional note. In Supervisor → Assign work each unit row, each level's metal-door row and each one-day task has a ⋮ menu (Assign, Status, Mark done, Notes & due date, Copy to another date, Remove with a confirmation). Use the Find box and Expand all / Collapse all to get around the table. The app warns when the same person is given the same work twice on the same day; several people on one job is fine. The daily report lists completed work, unfinished work, blockers with reasons, due items, per-person totals and the next day's plan.

Nothing carries over. A job is on a person's Today list only on the day the supervisor assigns it for; unfinished work is assigned again for another day. In Supervisor → Assign work every row (Level, Section, Category, Unit, and each level's metal-door categories) has Assign and Status buttons that change every task under that row at once; the Unit row changes that one task, and each item inside a unit has a tick box. On the Today list every open card has a big ✓ All done button above its checklist that finishes the whole job in one tap (Undo after); items can still be ticked one by one.

Supervisors can add one-day tasks from Supervisor → Assign work. Each level section has + Add one-day task: enter a task or category name, pick the date (Today, Tomorrow, the next weekdays or any date) and tick the staff. The task appears only on that date, on the supervisor table and on the assigned people's Today list. It is never added to the permanent categories and never carries over. Past one-day tasks stay in that day's history; use Schedule again to put the same task on another day. The arrows above the table choose which day's one-day tasks are shown, including future days.

Every day's report ends with a Site Cleaning & Maintenance section. It lists the everyday items (default: "Cleaned saw room.", editable in Supervisor → Daily log) plus any one-off notes added on the Report page for that day.

Use one-day tasks for field fixes, cleaning, stock movement and custom jobs. In the daily log each finished one-day task is listed under its own title. Dispatch shows planned work. Report shows current-day status including progress and blockers. Copy it for manual posting.

## Plan review

Open Supervisor → Plan review & task generation. Select an authorized PDF or image up to 4 MB. Save an empty draft to attach it before entering jobs. Open the attachment and transcribe confirmed work. Each draft line contains a unit, trade, title and one or more steps. Example rows:

~~~text
606 | Door hardware | Laundry dummy lock | Fit lock; Check operation
607 | Door hardware | Bypass handle | Fit handle
608 | Door hardware | Strike plate | Fit plate; Check latch
609 | Door hardware | Bathroom hardware | Fit confirmed accessories
~~~

Replace, add or remove lines and save the draft again. Publish the reviewed jobs once. Publication appends jobs and preserves existing progress. Re-entering the same physical work in another draft can create duplicates. Review repeated floor coverage manually. The suffix mapping and unit layout dictionary are separate site data in lib/site.mjs.

## Managed setup and migration

1. In an authorized Vercel project select Storage or Marketplace → Neon Postgres and connect the intended database branch. Check plan costs before accepting. Set DATABASE_URL to that branch's pooled connection string in the intended Vercel environment. Use an isolated branch for previews.
2. In that branch's Neon SQL Editor execute the complete migration.sql from the archive. It creates a single versioned project row schema and is safe to rerun. First access initializes an empty task board with one roster entry, Supervisor. No demo data or files are imported. Initialize project name, people, dates and reviewed jobs in the UI.
3. In Vercel Storage connect a **private** Blob store to the same environment. Ensure BLOB_READ_WRITE_TOKEN is present. The project key must be a high-entropy secret. Set SITE_KEY on the server (the supervisor key is fixed in code as 8808), and SITE_TIMEZONE to the project's IANA timezone before the first request (default UTC). Do not prefix these variables with NEXT_PUBLIC_. Keep .env.local private. Use separate secrets and storage for preview and production.
4. For a local managed rehearsal, copy .env.example to .env.local, fill the four secrets and timezone for a disposable project, execute the SQL, restart Next, enter the project key and select Supervisor. Check a two-device assignment, shared progress, an authorized small synthetic upload/download and the daily report. Local secret cookies use HTTP on loopback. Hosted cookies require HTTPS.
5. For a later authorized deployment choose the Next.js framework preset, Node 24.x, npm ci and npm run build. No deployment, database provisioning or publication is part of installation. Production project data survives builds in Neon and Blob. Back up both services together. The local demo and managed project are separate. To move a local demo between computers, stop the server and copy its entire .local directory privately alongside the source.

## Scope and checks

The project is sized for one crew. Writes use a revision guard to reject concurrent stale edits. Polling requires connectivity. The report is a current-day view, not a historical snapshot. The prototype supports manually reviewed unit work, with free-text extra-work locations for common areas. CAD tracing, door-schedule matching, automatic quantity takeoff, bulk multi-floor replication, per-unit geometry editing and background offline sync remain outside this build. Large files need a future direct-upload workflow. Roster names provide attribution, not verified personal identity. Do not give the supervisor key to general staff. Keep a separate browser profile for supervision on a shared device.

Setup references: [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Neon on Vercel](https://neon.com/docs/guides/vercel-overview), [private Vercel Blob](https://vercel.com/docs/vercel-blob/private-storage).

