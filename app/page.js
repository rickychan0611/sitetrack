"use client";
import { useState, useEffect, useRef, useCallback, memo } from "react";
import { createPortal } from "react-dom";
import { trPadded, pickLang } from "../lib/i18n.mjs";
import { mapTarget, planUnits, PLAN_BOX, PLAN_OTHER, PLAN_COMPASS } from "../lib/floorplan.mjs";
import {
  apply,
  categories,
  unitCategories,
  floorCategories,
  unitSteps,
  floorSteps,
  swingDoorKeys,
  scopeSlots,
  slotFind,
  crewOn,
  everyone,
  taskRef,
  duplicateWarnings,
  fixedName,
  sections,
  status,
  carried,
  section,
  floor,
  floors,
  unitType,
  unitTypes,
  doorTypes,
  takeoff,
  specsOf,
  metalOf,
  bathHwOf,
  reportParts,
  dueOf,
  scheduleLines,
  shiftDay,
  formatSiteDay,
  taskStatuses,
  automaticStatus,
  day,
  workOn,
  upkeepOf,
  siteJobs,
  itemProblems,
  assignedOn,
} from "../lib/site.mjs";
const tabs = ["Today", "Overview", "Materials", "Dispatch", "Report", "Supervisor"];
const menuLabels = {
  Today: "My jobs for today",
  Overview: "Site overview",
  Materials: "Materials and room type",
  Dispatch: "Who is doing what today",
  Report: "Send today’s report",
  Supervisor: "Supervisor controls",
};
const path = (n) => "/api/files?name=" + encodeURIComponent(n);
const shortDay = (d) => (d ? formatSiteDay(d) : "");
// One-tap date choices for the next week, plus the full date picker.
function QuickDates({ value, set, from }) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(from, i));
  const name = (d, i) => (i === 0 ? "Today" : i === 1 ? "Tomorrow" : formatSiteDay(d).replace(/,.*?(\d+)$/, " $1"));
  return (
    <div className="quick-dates" role="group" aria-label="Quick dates">
      {days.map((d, i) => (
        <button type="button" key={d} aria-pressed={value === d} onClick={() => set(d)}>{name(d, i)}</button>
      ))}
    </div>
  );
}
const slug = (x) => x.replace(/\s/g, "-").toLowerCase();
// ← date → switcher. `max` stops the forward arrow (e.g. at today).
function DayNav({ on, today, set, max, label }) {
  return (
    <div className="day-nav" aria-label={label}>
      <button type="button" aria-label="Previous day" onClick={() => set(shiftDay(on, -1))}>←</button>
      <div className="day-nav-date">
        <strong>{formatSiteDay(on)}</strong>
        {on === today ? <small>Today</small> : (
          <button type="button" className="day-nav-today" onClick={() => set(today)}>Back to today</button>
        )}
      </div>
      <button type="button" aria-label="Next day" disabled={!!max && on >= max} onClick={() => set(shiftDay(on, 1))}>→</button>
    </div>
  );
}
// Date field that shows "Fri, Dec 4" (no year) and opens the phone's calendar on tap.
function DateInput({ value, defaultValue = "", onChange, ...rest }) {
  const [own, setOwn] = useState(defaultValue);
  const v = value ?? own;
  return (
    <span className="date-input">
      <span className="date-face" aria-hidden="true">
        <span>{v ? formatSiteDay(v) : "Choose a date"}</span>
        <svg viewBox="0 0 20 20" width="16" height="16"><path fill="currentColor" d="M6 2a1 1 0 0 1 1 1v1h6V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1Zm10 6H4v8h12V8Z"/></svg>
      </span>
      <input
        type="date"
        value={v}
        {...rest}
        onClick={(e) => { try { e.currentTarget.showPicker(); } catch {} }}
        onChange={(e) => { if (value === undefined) setOwn(e.target.value); onChange?.(e); }}
      />
    </span>
  );
}
// Which job cards are open. Kept in this browser so cards stay open
// through the 4-second refresh and a page reload.
const OPEN_KEY = "sitetrack-open-jobs";
let openJobs = null;
function openSet() {
  if (!openJobs) {
    try {
      openJobs = new Set(JSON.parse(localStorage.getItem(OPEN_KEY) || "[]"));
    } catch {
      openJobs = new Set();
    }
  }
  return openJobs;
}
function useOpenJob(id) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(openSet().has(id)), [id]);
  const toggle = () => {
    const set = openSet();
    const next = !set.has(id);
    if (next) set.add(id);
    else set.delete(id);
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify([...set].slice(-300)));
    } catch {}
    setOpen(next);
  };
  return [open, toggle];
}
// Card header: big task title on the left, unit number + small section letter on the right.
function JobHead({ t, open, toggle, meta }) {
  const num = t.unit || (t.oneDay || t.common ? "Lv " + t.floor : "Site");
  const letter = t.unit ? section(t.unit) : t.oneDay ? t.section : "";
  const map = !!mapTarget(t);
  return (
    <button type="button" className={"job-toggle" + (map ? " has-map" : "")} aria-expanded={open} onClick={toggle}>
      <span className="job-chevron" aria-hidden="true">▸</span>
      <span className="job-main">
        <span className="job-name" translate={t.oneDay ? "no" : undefined}>{t.title}</span>
        {t.steps.length > 0 && !(t.steps.length === 1 && t.steps[0].label === "Complete") && (
          <span className="job-items">
            {t.steps.slice(0, 3).map((x) => x.label).join(" · ")}{t.steps.length > 3 ? " · +" + (t.steps.length - 3) + " more" : ""}
          </span>
        )}
        <span className="job-meta">{meta}</span>
      </span>
      <span className="job-unit" aria-label={letter ? "Unit " + num + ", section " + letter : num}>
        <span className="job-unit-num">{num}{letter && <small>/{letter}</small>}</span>
        {map && <span className="job-map-space" aria-hidden="true" />}
      </span>
    </button>
  );
}
// Small "Map" button that sits under the unit number (outside the card's toggle button).
function MapButton({ t }) {
  const [open, setOpen] = useState(false);
  const target = mapTarget(t);
  if (!target) return null;
  return (
    <>
      <button type="button" className="job-map-btn" aria-label={"Map of " + (t.unit ? "unit " + t.unit : "section " + target.section)} onClick={() => setOpen(true)}>
        <span><PinIcon />Map</span>
      </button>
      {open && createPortal(<MapModal target={target} close={() => setOpen(false)} />, document.body)}
    </>
  );
}
function PinIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path d="M8 1.5a4.5 4.5 0 0 0-4.5 4.5c0 3.2 4.5 8.5 4.5 8.5s4.5-5.3 4.5-8.5A4.5 4.5 0 0 0 8 1.5Zm0 6.2a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4Z" fill="currentColor" />
    </svg>
  );
}
// Floor plan of one level with the chosen unit in red. Every unit is labelled number + section, e.g. 615A.
function FloorPlan({ target: info }) {
  const b = PLAN_BOX;
  return (
    <svg className="floor-plan" viewBox={b.x + " " + b.y + " " + b.w + " " + b.h} role="img"
      aria-label={"Level " + info.floor + " floor plan, " + (info.endings.length > 1 ? "section " + info.section : "unit " + info.label) + " in red"}>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#fff" />
      {PLAN_OTHER.map((o, i) => {
        const [x, y, w, h] = o.box;
        return (
          <g key={i}>
            <rect x={x} y={y} width={w} height={h} fill="#ececec" stroke="#b5b5b5" strokeWidth="1.5" />
            {o.label && <text x={x + w / 2} y={y + h / 2} className="fp-other">{o.label}</text>}
          </g>
        );
      })}
      {planUnits(info.floor).map((u) => {
        const on = info.endings.includes(u.ending);
        return (
          <g key={u.unit}>
            <rect x={u.x} y={u.y} width={u.w} height={u.h} fill={on ? "#e51c00" : "#fafafa"} stroke={on ? "#8e1f0b" : "#616161"} strokeWidth={on ? 3 : 1.5} />
            <text x={u.x + u.w / 2} y={u.y + u.h / 2} className={"fp-label" + (on ? " on" : "")} translate="no">{u.label}</text>
          </g>
        );
      })}
      {PLAN_COMPASS.map((c) => <text key={c.label} x={c.x} y={c.y} className="fp-compass" translate="no">{c.label}</text>)}
    </svg>
  );
}
function MapModal({ target: info, close }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="assign-modal map-modal"
      onClose={(e) => { e.stopPropagation(); close(); }} onCancel={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) ref.current.close(); }}>
      <header>
        <div>
          <strong>{info.title}</strong>
          <small>{info.sub}</small>
        </div>
        <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
      </header>
      <div className="map-body">
        <FloorPlan target={info} />
        <p className="map-key"><i aria-hidden="true" /><span>{info.key + " · N, S, E, W = sides of the building"}</span></p>
      </div>
    </dialog>
  );
}
const stepCount = (checked) => checked.filter(Boolean).length + " of " + checked.length + " item" + (checked.length === 1 ? "" : "s");
// Read-only card for a past day: status at the end of that day.
function PastJob({ s, item, planned }) {
  const due = dueOf(s, item.task);
  const { task: t, facts } = item;
  const [open, toggle] = useOpenJob(t.id);
  return (
    <article className={"job-card past-job" + (open ? " open" : "")}>
      <JobHead t={t} open={open} toggle={toggle} meta={<>
        <span className={"ss-state ss-" + slug(planned ? "Assigned" : facts.state)}>{planned ? "Planned" : facts.state}</span>
        <span>{stepCount(facts.checked)}</span>
        {due && <span className="due-chip">Due {shortDay(due)}</span>}
      </>} />
      <MapButton t={t} />
      {open && <div className="job-body">
      {t.location && <p>{t.location}</p>}
      {t.notes?.length > 0 && <p className="task-note"><LatestNote t={t} /></p>}
      {!item.assigned && <p>Not assigned to you · you ticked items off</p>}
      <p>On this job that day · {(item.crew || facts.crew).join(", ") || "Nobody"}</p>
      <ul className="past-steps">
        {t.steps.map((x, i) => (
          <li key={i} className={facts.checked[i] ? "done" : ""}>
            <span className="box" aria-hidden="true">{facts.checked[i] ? "✓" : ""}</span>
            <span className="step-label">{x.label}</span>
            {item.ticked.includes(i) && <small>You did this</small>}
          </li>
        ))}
      </ul>
      </div>}
    </article>
  );
}
function Field({ label, children }) {
  return (
    <label>
      {label}
      {children}
    </label>
  );
}
function Form({ submit, children, button }) {
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        try {
          const ok = await submit(Object.fromEntries(new FormData(form)), form);
          if (ok) form.reset();
        } catch (error) {
          window.alert(error.message);
        }
      }}
    >
      {children}
      <button className="solid">{button}</button>
    </form>
  );
}
function Options({ items, ...p }) {
  return (
    <select {...p}>
      {items.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
}
// Phone photos are shrunk before upload (max 1800px JPEG), so big camera photos fit.
async function shrink(file) {
  if (!/^image\/(jpeg|png)$/.test(file.type) || file.size < 1.5e6) return file;
  try {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}
// Upload a note's photo or PDF. Returns { path, name } or null.
async function uploadDoc(file) {
  if (!file) return null;
  const f = await shrink(file);
  if (f.size > 4e6) throw Error("That file is over 4 MB. Choose a smaller photo or PDF.");
  return { path: await upload(f, "doc"), name: file.name };
}
async function upload(file, kind) {
  if (!file?.size) return "";
  const f = new FormData();
  f.set("file", file);
  f.set("kind", kind);
  const r = await fetch("/api/files", { method: "POST", body: f });
  if (!r.ok) throw Error(await r.text());
  return (await r.json()).path;
}
function Job({ t, actor, act, due }) {
  const mine = everyone(t).includes(actor);
  const [undoTicks, setUndoTicks] = useState(null);
  const [cheer, setCheer] = useState(false);
  const [open, toggle] = useOpenJob(t.id);
  const today = day(new Date());
  const late = false;
  const crewToday = t.oneDay ? t.crew : crewOn(t, today);
  return (
    <article className={"job-card" + (open ? " open" : "")}>
      <JobHead t={t} open={open} toggle={toggle} meta={<>
        <span className={"ss-state ss-" + slug(status(t))}>{status(t)}</span>
        <span>{stepCount(t.steps.map((x) => x.done))}</span>
        {due && <span className={"due-chip" + (due < today && status(t) !== "Completed" ? " late" : "")}>Due {shortDay(due)}</span>}
        {t.notes?.length > 0 && <span className="note-chip"><NoteIcon />{t.notes.length}</span>}
        {t.fixes?.length > 0 && !t.rework && <span className="fixed-chip">Fixed ×{t.fixes.length}</span>}
      </>} />
      <MapButton t={t} />
      {(() => {
        // Shown without tapping: a fix to do, a Can't do, and every note with its photo or PDF.
        const notes = t.notes || [];
        if (!t.rework && !notes.length && !t.block) return null;
        return (
          <div className="job-callouts">
            {t.block && (
              <div className="cant-banner">
                <b>Can't do:</b> <span>{t.block.note}</span>
                <small>{[t.block.by, t.block.on && shortDay(t.block.on)].filter(Boolean).join(" · ")}</small>
                {t.block.photo && <NoteFile file={{ path: t.block.photo, name: "Photo" }} small />}
              </div>
            )}
            {t.rework && <p className="job-fix">Fix needed: {t.rework.note}</p>}
            {notes.length > 0 && (
              <section className="job-notes" aria-label="Notes">
                <div className="job-notes-head">
                  <b><NoteIcon /> Notes</b>
                  <NotesButton t={t} act={act} actor={actor} title={t.title} label="Add note and files" noCount />
                </div>
                <ul>
                  {notes.map((n, i) => (
                    <li key={i} className={n.sup ? "sup" : ""}>
                      <div className="note-top"><b>{n.by}</b><small>{shortDay(n.on)}{n.edited ? " · edited" : ""}</small></div>
                      {n.text && <p translate="no">{n.text}</p>}
                      <NoteFile file={n.file} small />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        );
      })()}
      {open && <div className="job-body">
      {t.location && <p>{t.location}</p>}
      {!t.notes?.length && <div className="job-tools">
        <NotesButton t={t} act={act} actor={actor} title={t.title} label="Add note and files" noCount />
      </div>}
      {late && (
        <p className="carried">
          <i /> Not done · from {shortDay(t.when)}
        </p>
      )}
      <p>
        {status(t)} · {crewToday.join(", ") || "Open to claim"} · {shortDay(crewToday.length ? today : t.when)}
      </p>
      {status(t) === "Blocked" && !t.block && (
        <p role="status">Blocked · {t.statusOverride?.reason || "No reason recorded"}</p>
      )}
      <FileLink name={t.photo} />
      {mine && !t.block && (() => {
        // Inside the open card (so people see the items first): one tap finishes the whole job.
        // Undo puts back exactly what was ticked before.
        const allDone = t.steps.every((x) => x.done);
        if (t.rework) return (
          <div className="job-quick">
            <button type="button" className="quick-done" onClick={() => act({ op: "fixDone", id: t.id })}>✓ Fix done</button>
            <CantDo t={t} act={act} />
          </div>
        );
        return (
          <div className="job-quick">
            {allDone
              ? <><span className="quick-finished">✓ Completed</span><button type="button" className="link-btn"
                  onClick={() => { act(undoTicks ? { op: "setSteps", id: t.id, done: undoTicks } : { op: "allSteps", id: t.id, done: false }); setUndoTicks(null); }}>Undo</button></>
              : <button type="button" className="quick-done" onClick={() => {
                  setUndoTicks(t.steps.map((x) => x.done));
                  act({ op: "allSteps", id: t.id, done: true });
                  // A quick "well done" so people see the result straight away.
                  setCheer(true);
                  setTimeout(() => setCheer(false), 1600);
                }}>✓ All done</button>}
            {!allDone && <CantDo t={t} act={act} />}
            {cheer && typeof document !== "undefined" && createPortal(
              <div className="cheer" role="status"><span className="cheer-tick">✓</span><b>Nice work!</b><small>{t.title} done</small></div>, document.body)}
          </div>
        );
      })()}
      <div className="steps">
        {t.steps.map((x, i) => (
          <div key={i} className={"step" + (x.problem ? " has-problem" : "")}>
            <button
              className="step-check"
              disabled={!mine || (status(t) === "Blocked" && !x.done)}
              aria-pressed={x.done}
              onClick={() =>
                act({ op: "step", id: t.id, index: i, done: !x.done })
              }
            >
              <span className="box" aria-hidden="true">{x.done ? "✓" : ""}</span>
              <span className="step-label">{x.label}</span>
            </button>
            {mine && !x.done && !x.problem && !t.block && <CantDo t={t} act={act} index={i} label="Problem" className="problem-link" />}
            {x.problem && (
              <div className="step-problem">
                <span><b>Problem:</b> {x.problem.note}</span>
                <small>{[x.problem.by, shortDay(x.problem.on)].join(" · ")}</small>
                {x.problem.photo && <NoteFile file={{ path: x.problem.photo, name: "Photo" }} small />}
                {mine && <button type="button" className="link-btn" onClick={() => act({ op: "itemClear", id: t.id, index: i })}>Clear</button>}
              </div>
            )}
          </div>
        ))}
      </div>
      {mine && (t.block
        ? <button type="button" className="cant-clear" onClick={() => act({ op: "resolve", id: t.id })}>Can do it now</button>
        : null)}
      </div>}
    </article>
  );
}
// "Can't do": the worker says why the job can't go ahead. The job turns Blocked
// and shows in red for the supervisor until someone taps "Can do it now".
const CANT_REASONS = ["Waiting for material", "Area not ready", "Other trade not finished", "Damaged or wrong item"];
// "Can't do all" (whole job) or "Problem" (one item, with index): same pop-up.
function CantDo({ t, act, index, label = "Can't do all", className = "cant-link" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>{label}</button>
      {open && createPortal(<CantDoModal t={t} act={act} index={index} close={() => setOpen(false)} />, document.body)}
    </>
  );
}
function CantDoModal({ t, act, close, index }) {
  const item = index === undefined ? null : t.steps[index];
  const ref = useRef(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const text = [reason, note.trim()].filter(Boolean).join(": ");
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }}
      onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) ref.current.close(); }}>
      <form method="dialog" onSubmit={async (e) => {
        e.preventDefault();
        if (!text) return;
        setBusy(true);
        try {
          const photo = file ? await upload(await shrink(file), "photo") : "";
          ref.current.close();
          act(item ? { op: "itemProblem", id: t.id, index, note: text, photo } : { op: "block", id: t.id, note: text, photo });
        } catch (x) {
          setErr(x.message);
          setBusy(false);
        }
      }}>
        <header>
          <div>
            <strong>{item ? "Problem · " + item.label : "Can't do · " + t.title}</strong>
            <small>{[t.unit && "Unit " + t.unit, item && t.title].filter(Boolean).join(" · ")}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          <p className="assign-label">Why?</p>
          <div className="cant-reasons" role="radiogroup" aria-label="Why">
            {[...CANT_REASONS, "Other"].map((r) => (
              <button key={r} type="button" role="radio" aria-checked={reason === r} className={"cant-reason" + (reason === r ? " on" : "")}
                onClick={() => setReason(reason === r ? "" : r)}>{r}</button>
            ))}
          </div>
          <label className="assign-date">
            Details (optional)
            <textarea rows={2} maxLength={200} value={note} placeholder="e.g. Drywall not finished in bedroom" onChange={(e) => setNote(e.target.value)} />
          </label>
          <FilePick file={file} setFile={setFile} images />
          {err && <p className="assign-error">{err}</p>}
          <p className="assign-note">{item ? "Only this item is marked. The rest of the job can go ahead. The supervisor sees it in red." : "The job stops and shows in red for the supervisor until it can go ahead."}</p>
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="danger-solid" disabled={busy || !text}>{busy ? "Uploading…" : "Send"}</button>
        </footer>
      </form>
    </dialog>
  );
}
function Photo() {
  return (
    <Field label="Optional photo">
      <input type="file" name="photo" accept="image/jpeg,image/png" />
    </Field>
  );
}
function FileLink({ name }) {
  return name ? <a href={path(name)}>Download attachment</a> : null;
}
// Counts always carry their unit: "3 of 4 jobs done", "9 of 42 items".
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
function itemCount(list) {
  const steps = list.flatMap((t) => t.steps);
  return steps.length ? steps.filter((x) => x.done).length + " of " + plural(steps.length, "item") : "";
}
function progress(list) {
  if (!list.length) return "";
  if (list.length === 1) return itemCount(list);
  return list.filter((t) => status(t) === "Completed").length + " of " + plural(list.length, "job") + " done · " + itemCount(list);
}
// Due date, note and blocker reason for a job, shown to the supervisor.
function JobFacts({ t, today, act }) {
  if (!t) return null;
  const reason = status(t) === "Blocked" && (t.block?.note || t.statusOverride?.reason);
  const rejected = t.steps.filter((x) => x.rejectedBy?.length);
  if (!t.due && !t.notes?.length && !reason && !t.rework && !rejected.length && !t.fixes?.length && !itemProblems(t).length) return null;
  return (
    <div className="job-facts">
      {reason && <p className="job-blocked">{t.block ? "Can't do" : "Blocked"}: {reason}{t.block?.by ? " (" + t.block.by + (t.block.on ? ", " + shortDay(t.block.on) : "") + ")" : ""}</p>}
      {reason && t.block && act && <button type="button" className="ss-assign cant-clear-sm" onClick={(e) => { e.preventDefault(); e.stopPropagation(); act({ op: "resolve", id: t.id }); }}>Clear</button>}
      {reason && t.block?.photo && <NoteFile file={{ path: t.block.photo, name: "Blocker photo" }} small />}
      {itemProblems(t).map((pr) => (
        <p key={pr.index} className="job-blocked">Problem · {pr.label}: {pr.note} ({pr.by}, {shortDay(pr.on)})</p>
      ))}
      {rejected.length > 0 && (
        <p className="job-rejected">Rejected: {rejected.map((x) => x.label + " (" + x.rejectedBy.join(", ") + ")").join("; ")}</p>
      )}
      {t.fixes?.length > 0 && !t.rework && <span className="fixed-chip">Fixed ×{t.fixes.length} · {shortDay(t.fixes.at(-1).done)}</span>}
      {t.rework && <p className="job-fix">Fix needed: {t.rework.note}</p>}
      {t.due && <span className={"due-chip" + (t.due < today && status(t) !== "Completed" ? " late" : "")}>Due {shortDay(t.due)}</span>}
      {t.notes?.length > 0 && <p className="task-note"><LatestNote t={t} /></p>}
    </div>
  );
}
function unitState(list) {
  if (!list.length) return "Not started";
  const st = list.map(status);
  if (st.includes("Blocked")) return "Blocked";
  if (st.every((x) => x === "Completed")) return "Completed";
  if (st.some((x) => x === "In progress" || x === "Completed")) return "In progress";
  return st.includes("Assigned") ? "Assigned" : "Unassigned";
}
const unitsOn = (f, sec) =>
  Object.entries(sections)
    .filter(([k]) => !sec || k === sec)
    .flatMap(([, xs]) => xs.map((x) => f + x));
const qty = (t) =>
  [t.doors + " doors", t.casings + " casings", t.sills + " sills"].join(" · ");
function Counts({ rows }) {
  const list = Object.entries(rows).filter(([, n]) => n);
  return list.length ? (
    <ul className="ss-counts">
      {list.map(([k, n]) => (
        <li key={k}>
          <span>{k}</span>
          <b>{n}</b>
        </li>
      ))}
    </ul>
  ) : null;
}
function SpecEditor({ type, spec, admin, act }) {
  const [v, V] = useState(spec);
  useEffect(() => V(spec), [JSON.stringify(spec)]);
  const set = (k, n) => V({ ...v, doors: { ...v.doors, [k]: n } });
  const total = doorTypes.reduce((a, t) => a + (Number(v.doors[t.key]) || 0), 0);
  return (
    <details className="ss-section">
      <summary>
        <span>Type {type}</span>
        <small>
          {Object.values(unitTypes).filter((x) => x === type).length * floors.length} units · {total} doors · {v.baths ?? 1} bath · {v.sills} sills
        </small>
      </summary>
      <form
        className="ss-spec"
        onSubmit={(e) => {
          e.preventDefault();
          act({ op: "spec", type, doors: v.doors, sills: v.sills, baths: v.baths ?? 1 });
        }}
      >
        {doorTypes.map((t) => (
          <label key={t.key}>
            <span>
              {t.label}
              <small>{Object.keys(t.hw).join(" + ")}</small>
            </span>
            <input
              type="number"
              min="0"
              max="20"
              inputMode="numeric"
              disabled={!admin}
              value={v.doors[t.key] || 0}
              onChange={(e) => set(t.key, e.target.value)}
            />
          </label>
        ))}
        <label>
          <span>Bathrooms<small>each gets the bathroom hardware set</small></span>
          <input
            type="number"
            min="0"
            max="20"
            inputMode="numeric"
            disabled={!admin}
            value={v.baths ?? 1}
            onChange={(e) => V({ ...v, baths: e.target.value })}
          />
        </label>
        <label>
          <span>Window sills</span>
          <input
            type="number"
            min="0"
            max="20"
            inputMode="numeric"
            disabled={!admin}
            value={v.sills}
            onChange={(e) => V({ ...v, sills: e.target.value })}
          />
          {Number(v.doors?.balcony) > 0 && <small className="field-hint">Windows only. The patio door sill is added for you.</small>}
        </label>
        {admin ? (
          <button className="solid">Save type {type}</button>
        ) : (
          <p className="ss-note">Unlock Supervisor controls to edit.</p>
        )}
      </form>
    </details>
  );
}
function MetalEditor({ f, n, admin, act }) {
  const [v, V] = useState(n);
  useEffect(() => V(n), [n]);
  return (
    <form
      className="ss-metal"
      onSubmit={(e) => {
        e.preventDefault();
        act({ op: "metal", floor: f, count: v });
      }}
    >
      <span>{"Metal doors (hallway, stairs" + (f === "1" ? ", entrance" : "") + ")"}</span>
      <input
        type="number"
        min="0"
        max="50"
        inputMode="numeric"
        disabled={!admin}
        value={v}
        onChange={(e) => V(e.target.value)}
      />
      {admin && Number(v) !== n && <button className="solid">Save</button>}
    </form>
  );
}
function Takeoff({ s, admin, act, open }) {
  const all = floors.flatMap((f) => unitsOn(f)),
    t = takeoff(s, all),
    metal = metalOf(s),
    specs = specsOf(s),
    metalTotal = floors.reduce((a, f) => a + metal[f], 0);
  return (
    <>
    <details className="ss-floor" open={open}>
      <summary>
        <span>Doors, hardware &amp; sills</span>
        <small>
          {qty(t)} · {metalTotal} metal doors
        </small>
      </summary>
      <div className="ss-body">
        <h4>Unit doors · whole building</h4>
        <Counts rows={Object.fromEntries(doorTypes.map((d) => [d.label, t.byType[d.label] || 0]))} />
        <p className="sub-head">Subtotal, already counted above</p>
        <Counts rows={{ "Interior swing doors (Door installation)": doorTypes.filter((d) => swingDoorKeys.includes(d.key)).reduce((n, d) => n + (t.byType[d.label] || 0), 0) }} />
        <h4>Door hardware</h4>
        <Counts rows={{ ...t.hw, "Entry door closer": t.byType["Entry door"] || 0 }} />
        <h4>Bathroom hardware · {t.baths} bathrooms</h4>
        <Counts rows={t.bathHw} />
        <BathHwEditor items={bathHwOf(s)} admin={admin} act={act} />
        <h4>Casing &amp; sills</h4>
        <Counts
          rows={{
            "Door casings (inside + outside)": t.casings,
            "Window sills": t.sills,
            "Metal doors (common areas)": metalTotal,
            "Metal door hardware sets": metalTotal,
            "Metal door closers": metalTotal,
          }}
        />
      </div>
    </details>
    <details className="ss-floor">
      <summary>
        <span>Unit types</span>
        <small>{new Set(Object.values(unitTypes)).size} types · edit if a count is wrong</small>
      </summary>
      <div className="ss-types">
      {[...new Set(Object.values(unitTypes))].sort().map((type) => (
        <SpecEditor key={type} type={type} spec={specs[type]} admin={admin} act={act} />
      ))}
      </div>
    </details>
    </>
  );
}
// Supervisor: change any task's status from anywhere in the app.
function StatusModal({ task, staff, act, close }) {
  const ref = useRef(null);
  const override = task.statusOverride;
  const [value, setValue] = useState(override?.state || "");
  const [worker, setWorker] = useState(override?.worker || "");
  const [reason, setReason] = useState(override?.reason || "");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const where = task.unit ? "Unit " + task.unit : task.location || "Site";
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          ref.current.close();
          act({ op: "supervisorStatus", id: task.id, state: value || null,
            worker: value === "Completed" ? worker : "", reason: value === "Blocked" ? reason : "" });
        }}
      >
        <header>
          <div>
            <strong>Status · {task.title}</strong>
            <small>{where} · now {status(task)}{override ? " (set by supervisor)" : ""}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          <p className="assign-label">Status</p>
          <div className="status-choices" role="radiogroup" aria-label="Status">
            <label className="assign-person">
              <input type="radio" name="state" checked={value === ""} onChange={() => setValue("")} />
              <span>Automatic ({automaticStatus(task)})</span>
            </label>
            {taskStatuses.map((state) => (
              <label key={state} className="assign-person">
                <input type="radio" name="state" checked={value === state} onChange={() => setValue(state)} />
                <span className={"ss-state ss-" + slug(state)}>{state}</span>
              </label>
            ))}
          </div>
          {value === "Completed" && (
            <label className="assign-date">
              Who did the work (optional)
              <select value={worker} onChange={(e) => setWorker(e.target.value)}>
                <option value="">Unspecified</option>
                {staff.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
          )}
          {value === "Blocked" && (
            <label className="assign-date">
              Reason (optional)
              <input maxLength={500} value={reason} placeholder={task.block?.note || "e.g. Missing material"} onChange={(e) => setReason(e.target.value)} />
            </label>
          )}
          <p className="assign-note">Automatic follows the checklist. Any other choice overrides it until you set it back to Automatic.</p>
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="solid">Save status</button>
        </footer>
      </form>
    </dialog>
  );
}
function SupervisorTask({ task, staff, act, onPick }) {
  const override = task.statusOverride;
  const [value, setValue] = useState(override?.state || "");
  const [worker, setWorker] = useState(override?.worker || "");
  const [reason, setReason] = useState(override?.reason || "");
  const [saving, setSaving] = useState(false);
  async function save() {
    setSaving(true);
    try {
      await act({ op: "supervisorStatus", id: task.id, state: value || null,
        worker: value === "Completed" ? worker : "", reason: value === "Blocked" ? reason : "" });
    } finally {
      setSaving(false);
    }
  }
  return (
    <fieldset className="supervisor-task">
      <legend>{task.title}</legend>
      <span>{status(task)} · {override ? "Supervisor override" : "Automatic"}</span>
      <span>Crew · {task.crew.join(", ") || "Nobody assigned"}</span>
      <label>Task status
        <select value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="">Use automatic status ({automaticStatus(task)})</option>
          {taskStatuses.map((state) => <option key={state}>{state}</option>)}
        </select>
      </label>
      {value === "Completed" && <label>Actual worker (optional)
        <select value={worker} onChange={(e) => setWorker(e.target.value)}>
          <option value="">Unspecified</option>
          {staff.map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>}
      {value === "Blocked" && <label>Reason (optional)
        <input maxLength={500} value={reason} placeholder={task.block?.note || ""} onChange={(e) => setReason(e.target.value)} />
      </label>}
      <button type="button" disabled={saving} onClick={save}>Save status</button>
      <button type="button" onClick={() => onPick(task)}>Edit assignment</button>
    </fieldset>
  );
}

// Item list for one unit + category, or (u = null) for one floor's metal-door category.
function UnitDetail({ s, u, f, c, jobs, onPick, act }) {
  const sp = u ? specsOf(s)[unitType(u)] : null;
  if (u && !sp) return null;
  const doors = sp ? doorTypes.filter((t) => sp.doors[t.key]) : [];
  const planned = u ? unitSteps(u, c, specsOf(s), bathHwOf(s)) : floorSteps(f, c, metalOf(s));
  const steps = jobs.flatMap((t) =>
    t.steps.map((x, index) => ({
      ...x,
      index,
      task: t,
      crew: t.crew.filter((n) => !(x.rejectedBy || []).includes(n)),
      block: status(t) === "Blocked",
      name:
        [t.title, t.location].filter(Boolean).join(" · ") +
        (t.steps.length > 1 ? " — " + x.label : ""),
    })),
  );
  const used = new Set();
  const find = (test) => {
    const x = steps.find((x) => !used.has(x) && test(x.label));
    if (x) used.add(x);
    return x;
  };
  let rows = [];
  if (c === "Door casing")
    rows = doors.map((t) => ({
      key: t.key,
      label: t.label + " · casing",
      qty: sp.doors[t.key] * 2,
      step: find((l) => l === t.label || l.startsWith(t.label + " ×")),
    }));
  else if (c === "Door hardware")
    rows = doors.map((t) => ({
      key: t.key,
      label: t.label + " · " + Object.entries(t.hw).map(([h, k]) => (k > 1 ? k + " " : "") + h).join(" + "),
      qty: sp.doors[t.key],
      step: find((l) => l.endsWith("· " + t.label)),
    }));
  else if (c === "Window sill")
    rows = Array.from({ length: sp.sills }, (_, i) => ({
      key: i,
      label: "Sill " + (i + 1),
      qty: 1,
      step: find((l) => l === "Sill " + (i + 1)),
    }));
  else if (planned.length)
    rows = planned.map((label, i) => ({ key: i, label, qty: "", step: find((l) => l === label) }));
  else
    rows = steps.map((x, i) => ({ key: i, label: x.name, qty: "", step: (used.add(x), x) }));
  const extra = steps.filter((x) => !used.has(x));
  return (
    <>
    {!onPick && jobs.filter((t) => t.statusOverride).map((t) => <p key={t.id}>{t.title} · {status(t)} (Supervisor override)</p>)}
    <ul className="ss-items">
      {[...rows, ...extra.map((x, i) => ({ key: "x" + i, label: x.name, qty: "", step: x }))].map((r) => (
        <li
          key={r.key}
          className={(r.step?.done ? "done" : r.step?.block ? "blocked" : "") + (onPick && r.step ? " pickable" : "")}
          onClick={onPick && r.step ? () => onPick(r.step.task) : undefined}
          role={onPick && r.step ? "button" : undefined}
          tabIndex={onPick && r.step ? 0 : undefined}
        >
          {onPick && (
            r.step ? (
              <button type="button" className={"ss-tick" + (r.step.done ? " on" : "")} aria-pressed={r.step.done}
                aria-label={(r.step.done ? "Untick " : "Tick ") + r.label}
                onClick={(e) => { e.stopPropagation(); act({ op: "step", id: r.step.task.id, index: r.step.index, done: !r.step.done }); }}>
                {r.step.done ? "✓" : ""}
              </button>
            ) : <span className="ss-tick off" aria-hidden="true" />
          )}
          <span className="ss-item-label">{r.label}</span>
          <span className="ss-item-state">
            {r.step &&
              (r.step.done ? (
                <span className="ss-done">{r.step.task.statusOverride ? "Step checked ✓" : "DONE ✓"}</span>
              ) : r.step.block ? (
                <span className="ss-blk">Blocked</span>
              ) : r.step.task && carried(r.step.task, day(new Date())) ? (
                <span className="ss-late-txt">Not done</span>
              ) : !r.step.task.statusOverride && r.step.crew.length > 0 ? (
                <span className="ss-wip">In progress</span>
              ) : null)}
          </span>
          <span className="ss-item-who">
            {r.step && (r.step.crew.length ? r.step.crew.map((n) => (
              <span key={n} className="ss-person"><i style={{ background: dot(n) }} />{n}</span>
            )) : <span className="ss-none">—</span>)}
            {r.step?.rejectedBy?.length > 0 && <span className="reject-tag">Rejected · {r.step.rejectedBy.join(", ")}</span>}
            {r.step?.problem && <span className="reject-tag">Problem · {r.step.problem.by}</span>}
          </span>
        </li>
      ))}
    </ul>
    </>
  );
}
function Dates({ sc, onEdit }) {
  // No placeholder dates: show nothing set until the supervisor sets real ones.
  if (!sc) {
    const today = day(new Date());
    return (
      <span className="ss-dates ss-nodates" title="Planning dates for this trade. They don't put anyone on a day's plan; Assign does.">
        Schedule: not set
        {onEdit && (
          <button type="button" className="ss-edit" aria-label="Set dates" title="Set dates"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onEdit({ start: today, end: today }); }}>
            <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
              <path fill="currentColor" d="M13.9 2.6a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8l-9.5 9.5-3.9 1a.6.6 0 0 1-.7-.7l1-3.9 9.6-9.4Zm1.7 1.1a.5.5 0 0 0-.7 0l-1.1 1.1 1.4 1.4 1.1-1.1a.5.5 0 0 0 0-.7l-.7-.7Zm-1.5 3.5-1.4-1.4-7.2 7.2-.5 1.9 1.9-.5 7.2-7.2Z"/>
            </svg>
          </button>
        )}
      </span>
    );
  }
  const n = Math.round((Date.parse(sc.end) - Date.parse(sc.start)) / 86400000) + 1;
  const fmt = shortDay;
  return (
    <span className="ss-dates" title="Planning dates for this trade. They don't put anyone on a day's plan; Assign does.">
      Schedule: {fmt(sc.start)} → {fmt(sc.end)} · {n} day{n === 1 ? "" : "s"}
      {onEdit && (
        <button
          type="button"
          className="ss-edit"
          aria-label="Edit dates"
          title="Edit dates"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onEdit(sc);
          }}
        >
          <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
            <path fill="currentColor" d="M13.9 2.6a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8l-9.5 9.5-3.9 1a.6.6 0 0 1-.7-.7l1-3.9 9.6-9.4Zm1.7 1.1a.5.5 0 0 0-.7 0l-1.1 1.1 1.4 1.4 1.1-1.1a.5.5 0 0 0 0-.7l-.7-.7Zm-1.5 3.5-1.4-1.4-7.2 7.2-.5 1.9 1.9-.5 7.2-7.2Z"/>
          </svg>
        </button>
      )}
    </span>
  );
}
// Rainbow colours, given out in staff-list order.
const RAINBOW = ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#3949ab", "#8e24aa"];
let staffOrder = [];
const dot = (n) => {
  const i = staffOrder.indexOf(n);
  return RAINBOW[(i < 0 ? [...n].reduce((a, ch) => a + ch.charCodeAt(0), 0) : i) % RAINBOW.length];
};
function Who({ list }) {
  const crew = [...new Set(list.flatMap((t) => t.crew))];
  if (!list.length) return <span className="ss-who" />;
  return (
    <span className="ss-who">
      {crew.length
        ? crew.map((n) => (
            <span key={n} className="ss-person">
              <i style={{ background: dot(n) }} />
              {n}
            </span>
          ))
        : "Nobody assigned"}
    </span>
  );
}
function DatesModal({ d, act, close }) {
  const ref = useRef(null);
  const [start, S] = useState(d.start);
  const [end, E] = useState(d.end);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const n = start && end ? Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1 : 0;
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <form
        method="dialog"
        onSubmit={async (e) => {
          e.preventDefault();
          ref.current.close();
          act({ op: "schedule", floor: d.f, section: d.sec, category: d.c, start, end });
        }}
      >
        <header>
          <div>
            <strong>Schedule · {d.c}</strong>
            <small>Level {d.f} · {d.sec ? "Section " + d.sec : "common areas"}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          <div className="field-row">
            <label className="assign-date">
              Start date
              <DateInput required value={start} onChange={(e) => S(e.target.value)} />
            </label>
            <label className="assign-date">
              End date
              <DateInput required min={start} value={end} onChange={(e) => E(e.target.value)} />
            </label>
          </div>
          <p className="assign-note">{n > 0 ? n + " day" + (n === 1 ? "" : "s") : "End date must be on or after the start date"}</p>
          <p className="assign-note">Planning dates only. They don't put anyone on a day's plan: use Assign for that.</p>
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="solid" disabled={n < 1}>Save</button>
        </footer>
      </form>
    </dialog>
  );
}
// In-app "Are you sure?" pop-up. Used for every delete instead of the browser's
// confirm(), which some phones and in-app browsers block without showing anything.
function ConfirmModal({ title, message, yes = "Remove", onYes, close, tone = "danger" }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    // stopPropagation: React passes a nested dialog's close/cancel up to the pop-up behind it.
    <dialog ref={ref} className="assign-modal confirm-modal"
      onClose={(e) => { e.stopPropagation(); close(); }} onCancel={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) ref.current.close(); }}>
      <div className="confirm-body" role="alertdialog" aria-label={title}>
        <strong>{title}</strong>
        <p>{message}</p>
      </div>
      <footer>
        <button type="button" onClick={() => ref.current.close()}>Cancel</button>
        <button type="button" className={tone === "danger" ? "danger-solid" : "solid"} autoFocus onClick={() => { ref.current.close(); onYes(); }}>{yes}</button>
      </footer>
    </dialog>
  );
}
// A delete button that asks first.
function ConfirmButton({ className = "danger", label = "Remove", title, message, yes, onYes }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}>{label}</button>
      {open && <ConfirmModal title={title} message={message} yes={yes} onYes={onYes} close={() => setOpen(false)} />}
    </>
  );
}
// Name of a supervisor-table row.
const scopeLabel = (sc) =>
  sc.unit ? "Unit " + sc.unit + (sc.category ? " · " + sc.category : "")
  : ["Level " + sc.floor, sc.section && "Section " + sc.section, sc.category].filter(Boolean).join(" · ");
// Assign / Status buttons on a supervisor-table row (level, section, category or unit).
function RowActions({ scope, onAssign, onStatus }) {
  const stop = (fn) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    fn(scope);
  };
  return (
    <span className="row-actions">
      <button type="button" className="ss-assign" onClick={stop(onAssign)}>Assign</button>
      <button type="button" className="ss-assign" onClick={stop(onStatus)}>Status</button>
    </span>
  );
}
// Change the status of every task under a row at once.
function ScopeStatusModal({ s, scope, act, close }) {
  const ref = useRef(null);
  const tasks = scopeSlots(s, scope).map((x) => slotFind(s, x)).filter(Boolean);
  const total = scopeSlots(s, scope).length;
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const counts = taskStatuses.map((x) => [x, tasks.filter((t) => status(t) === x).length]).filter(([, n]) => n);
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          ref.current.close();
          act({ op: "statusScope", floor: scope.floor, section: scope.section, category: scope.category, unit: scope.unit,
            state: value || null, reason: value === "Blocked" ? reason : "" });
        }}
      >
        <header>
          <div>
            <strong>Status · {scopeLabel(scope)}</strong>
            <small>{total} task{total === 1 ? "" : "s"}{counts.length ? " · now " + counts.map(([x, n]) => n + " " + x.toLowerCase()).join(", ") : ""}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          <p className="assign-label">Set every task here to</p>
          <div className="status-choices" role="radiogroup" aria-label="Status">
            <label className="assign-person">
              <input type="radio" name="state" checked={value === ""} onChange={() => setValue("")} />
              <span>Automatic (follows the checklist)</span>
            </label>
            {taskStatuses.map((state) => (
              <label key={state} className="assign-person">
                <input type="radio" name="state" checked={value === state} onChange={() => setValue(state)} />
                <span className={"ss-state ss-" + slug(state)}>{state}</span>
              </label>
            ))}
          </div>
          {value === "Blocked" && (
            <label className="assign-date">
              Reason (optional)
              <input maxLength={500} value={reason} placeholder="e.g. Missing material" onChange={(e) => setReason(e.target.value)} />
            </label>
          )}
          <p className="assign-note">Applies to all {total} task{total === 1 ? "" : "s"} under {scopeLabel(scope)}. Automatic removes any status you set, so the checklist decides again.</p>
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="solid">Save status</button>
        </footer>
      </form>
    </dialog>
  );
}
// Assign people to every task under a row at once, for one work day.
function CategoryAssignModal({ s, scope, act, close, on }) {
  const staff = s.staff;
  const today = day(new Date());
  const slots = scopeSlots(s, scope);
  const d = { tasks: slots.map((x) => slotFind(s, x)) };
  const ref = useRef(null);
  // Per person, for the chosen work day: "all" (on every task here that day),
  // "none", or "some" (left as is). A tick means "assigned on this day".
  const ticksFor = (w) => Object.fromEntries(
    staff.map((n) => {
      const k = d.tasks.filter((t) => t && crewOn(t, w).includes(n)).length;
      return [n, k && k === slots.length ? "all" : k ? "some" : "none"];
    }),
  );
  const start = on && on >= today ? on : today;
  const [when, setWhen] = useState(start);
  const [reworkAsk, setReworkAsk] = useState(null);
  const [init, setInit] = useState(() => ticksFor(start));
  const [st, S] = useState(init);
  const [err, setErr] = useState("");
  const [asking, ask] = useAskFirst();
  const W = (v) => {
    if (v < today) return setErr("Past dates are not allowed. Pick today or a later day.");
    setErr("");
    setWhen(v);
    const t = ticksFor(v);
    setInit(t);
    S(t);
  };
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }} onClick={(e) => e.target === ref.current && ref.current.close()}>
      {asking}
      {reworkAsk && <ReworkModal title={scopeLabel(scope)} count={reworkAsk.count} onReopen={reworkAsk.onReopen} onPlain={reworkAsk.onPlain} close={() => setReworkAsk(null)} />}
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          // Always send everyone ticked, so the day's record is written even with no change.
          const add = staff.filter((n) => st[n] === "all");
          const remove = staff.filter((n) => st[n] === "none" && init[n] !== "none");
          const save = () => {
            ref.current.close();
            if (add.length || remove.length)
              act({ op: "assignScope", floor: scope.floor, section: scope.section, category: scope.category, unit: scope.unit, add, remove, when });
          };
          const fresh = add.filter((n) => init[n] !== "all");
          // Completed work being assigned again: ask whether it's a fix.
          const completed = fresh.length ? d.tasks.filter((t) => t && status(t) === "Completed").length : 0;
          const save2 = (rework, reworkFile) => {
            ref.current.close();
            act({ op: "assignScope", floor: scope.floor, section: scope.section, category: scope.category, unit: scope.unit, add, remove, when, rework, reworkFile });
          };
          const go = () => (completed ? setReworkAsk({ count: completed, onReopen: (note, f) => save2(note, f), onPlain: () => save2() }) : save());
          const warn = duplicateWarnings(s, { when, people: fresh, slots });
          if (warn.length) ask({ title: "Already assigned", message: warn.join("\n") + "\n\nAssign anyway?", yes: "Assign anyway", tone: "neutral", onYes: go });
          else go();
        }}
      >
        <header>
          <div>
            <strong>Assign · {scopeLabel(scope)}</strong>
            <small>{slots.length} task{slots.length === 1 ? "" : "s"}{scope.category && !scope.unit && !scope.section ? " · common areas" : ""}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          <p className="assign-label">Work day · {shortDay(when)}</p>
          <QuickDates value={when} set={W} from={today} />
          <label className="assign-date">
            Or pick any date (today or later)
            <DateInput required value={when} min={today} onChange={(e) => W(e.target.value)} />
          </label>
          {err && <p className="assign-error">{err}</p>}
          <p className="assign-label">On these tasks on {shortDay(when)}</p>
          {staff.map((n) => (
            <label key={n} className="assign-person">
              <input
                type="checkbox"
                checked={st[n] === "all"}
                ref={(el) => el && (el.indeterminate = st[n] === "some")}
                onChange={() => S({ ...st, [n]: st[n] === "all" ? "none" : "all" })}
              />
              <i style={{ background: dot(n) }} />
              <span>{n}</span>
              {st[n] === "some" && <small className="assign-some">some tasks</small>}
            </label>
          ))}
          <p className="assign-note">Ticked people are put on all {slots.length} task{slots.length === 1 ? "" : "s"} under {scopeLabel(scope)} for this day only. Unticked people are taken off. Nothing carries over: assign again for another day.</p>
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="solid">Save</button>
        </footer>
      </form>
    </dialog>
  );
}
// Notes on a job: a small icon with a count. Opens a pop-up with the notes
// and a box to add one. Supervisors and people on the job can add notes.
const NoteIcon = () => (
  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
    <path fill="currentColor" d="M5 3h10a2 2 0 0 1 2 2v7.6a2 2 0 0 1-.6 1.4l-3 3a2 2 0 0 1-1.4.6H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm0 2v10h6v-2a2 2 0 0 1 2-2h2V5H5Zm2 2h6v1.5H7V7Zm0 3h4v1.5H7V10Z" />
  </svg>
);
function NotesButton({ t, scope, act, actor, admin, title, label, noCount }) {
  const [open, setOpen] = useState(false);
  const n = t?.notes?.length || 0;
  return (
    <>
      <button type="button" className={"note-btn" + (n ? " has" : "") + (label ? " wide" : "")} aria-label={(n ? n + " notes. " : "") + "Notes and files for " + title}
        title="Notes & files" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}>
        <NoteIcon />{label ? <span>{label}{n && !noCount ? " (" + n + ")" : ""}</span> : n > 0 && <span className="note-count">{n}</span>}
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <NotesModal t={t} scope={scope} act={act} actor={actor} admin={admin} title={title} close={() => setOpen(false)} />, document.body)}
    </>
  );
}
function NotesModal({ t, scope, act, actor, admin, title, close }) {
  const ref = useRef(null);
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [removing, setRemoving] = useState(null);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const notes = t?.notes || [];
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }}
      onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) ref.current.close(); }}>
      {removing !== null && (
        <ConfirmModal title="Delete this note?" yes="Delete" message={"“" + (notes[removing]?.text || notes[removing]?.file?.name || "") + "” will be deleted. This can't be undone."}
          onYes={() => act({ op: "noteRemove", id: t.id, index: removing })} close={() => setRemoving(null)} />
      )}
      <form method="dialog" onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() && !file) return;
        setBusy(true);
        setErr("");
        try {
          const f = await uploadDoc(file);
          const body = { op: "addNote", text, ...(f ? { file: f } : {}) };
          if (await act(t ? { ...body, id: t.id } : { ...body, ...scope })) {
            setText("");
            setFile(null);
          }
        } catch (x) {
          setErr(x.message);
        }
        setBusy(false);
      }}>
        <header>
          <div>
            <strong>Notes & files · {title}</strong>
            <small>Shown on the worker's list and in the supervisor table</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          {notes.length ? (
            <ul className="notes-list">
              {notes.map((n, i) => (
                <li key={i}>
                  {editing === i ? (
                    <div className="note-edit">
                      <textarea rows={3} maxLength={300} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Edit note" />
                      <div className="note-edit-actions">
                        <button type="button" onClick={() => setEditing(null)}>Cancel</button>
                        <button type="button" className="solid" disabled={!draft.trim() && !n.file}
                          onClick={async () => { if (await act({ op: "noteEdit", id: t.id, index: i, text: draft })) setEditing(null); }}>Save</button>
                      </div>
                    </div>
                  ) : n.text && <p translate="no">{n.text}</p>}
                  <NoteFile file={n.file} />
                  <div className="note-meta">
                    <small>{n.by} · {shortDay(n.on)}{n.edited ? " · edited" : ""}</small>
                    {(admin || n.by === actor) && editing !== i && (
                      <>
                        <button type="button" className="link-btn" onClick={() => { setEditing(i); setDraft(n.text || ""); }}>Edit</button>
                        <button type="button" className="link-btn danger-link" onClick={() => setRemoving(i)}>Delete</button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="assign-note">No notes yet.</p>}
          <label className="assign-date">
            Add a note
            <textarea rows={3} maxLength={300} value={text} placeholder="e.g. Sill 2 cracked, needs a new piece" onChange={(e) => setText(e.target.value)} />
            <span className="field-count">{text.length}/300</span>
          </label>
          <FilePick file={file} setFile={setFile} />
          {err && <p className="assign-error">{err}</p>}
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Close</button>
          <button className="solid" disabled={busy || (!text.trim() && !file)}>{busy ? "Uploading…" : "Add note"}</button>
        </footer>
      </form>
    </dialog>
  );
}
const ClipIcon = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M13.6 3.2a3 3 0 0 1 4.2 4.2l-7.5 7.6a5 5 0 0 1-7.1-7.1l6.4-6.4 1.4 1.4-6.4 6.4a3 3 0 1 0 4.3 4.3l7.5-7.6a1 1 0 0 0-1.4-1.4l-6.9 6.9-1.4-1.4 6.9-7Z" /></svg>
);
// "Add photo or PDF" button with the chosen file shown next to it.
function FilePick({ file, setFile, images }) {
  const ref = useRef(null);
  return (
    <div className="file-pick">
      <input ref={ref} className="file-input-hidden" type="file" accept={images ? "image/jpeg,image/png" : "image/jpeg,image/png,application/pdf"} hidden
        onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = ""; }} />
      <button type="button" className="file-btn" onClick={() => ref.current?.click()}><ClipIcon /> <span>{file ? "Change file" : images ? "Add photo" : "Add photo or PDF"}</span></button>
      {file && (
        <span className="file-chosen" translate="no">
          {file.name}
          <button type="button" className="link-btn" aria-label="Remove file" onClick={() => setFile(null)}>×</button>
        </span>
      )}
    </div>
  );
}
// A note's attachment: photo thumbnail (tap to open) or PDF link.
function NoteFile({ file, small }) {
  if (!file) return null;
  const pdf = file.path.endsWith(".pdf");
  return pdf ? (
    <a className={"note-file pdf" + (small ? " small" : "")} href={path(file.path)} translate="no">
      <span className="pdf-badge">PDF</span><span className="note-file-name">{file.name}</span>
    </a>
  ) : (
    <a className={"note-file img" + (small ? " small" : "")} href={path(file.path) + "&view=1"} target="_blank" rel="noopener">
      <img src={path(file.path) + "&view=1"} alt={file.name} loading="lazy" />
    </a>
  );
}
// Latest note, shown on closed cards and rows.
function LatestNote({ t }) {
  const n = t?.notes?.at(-1);
  if (!n) return null;
  return (
    <span className="latest-note"><NoteIcon /> <b>{n.by}:</b> <span translate="no">{n.text}</span>{n.file && <> <NoteFile file={n.file} small /></>}
      {t.notes.length > 1 ? " (+" + (t.notes.length - 1) + ")" : ""}</span>
  );
}
// Reopen completed work for a fix. With onPlain, also offers "Assign only".
function ReworkModal({ count, title, onReopen, onPlain, close }) {
  const ref = useRef(null);
  const [note, setNote] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }}
      onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) ref.current.close(); }}>
      <form method="dialog" onSubmit={async (e) => {
        e.preventDefault();
        if (!note.trim()) return;
        setBusy(true);
        try {
          const f = await uploadDoc(file);
          ref.current.close();
          onReopen(note.trim(), f);
        } catch (x) {
          setErr(x.message);
          setBusy(false);
        }
      }}>
        <header>
          <div>
            <strong>{onPlain ? "This work is already completed" : "Reopen for a fix"}</strong>
            <small>{title}{count > 1 ? " · " + count + " completed jobs" : ""}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          <p className="assign-note">Reopening keeps what was ticked and the day it was completed. The job shows as In progress with your fix note until someone taps Fix done.</p>
          <label className="assign-date">
            What needs fixing
            <textarea rows={3} maxLength={300} value={note} placeholder="e.g. Re-caulk sill 2" onChange={(e) => setNote(e.target.value)} />
          </label>
          <p className="assign-label">Deficiency list or photo (optional)</p>
          <FilePick file={file} setFile={setFile} />
          {err && <p className="assign-error">{err}</p>}
        </div>
        <footer>
          {onPlain && <button type="button" className="footer-left" onClick={() => { ref.current.close(); onPlain(); }}>Assign only</button>}
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="solid" disabled={busy || !note.trim()}>{busy ? "Uploading…" : "Reopen for fix"}</button>
        </footer>
      </form>
    </dialog>
  );
}
// One due date for a whole section (every trade in it).
function SectionDueModal({ d, act, close }) {
  const ref = useRef(null);
  const [due, setDue] = useState(d.due || "");
  const today = day(new Date());
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }} onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) ref.current.close(); }}>
      <form method="dialog" onSubmit={(e) => {
        e.preventDefault();
        ref.current.close();
        act({ op: "sectionDue", floor: d.floor, section: d.section, due });
      }}>
        <header>
          <div>
            <strong>Due date</strong>
            <small>{"Level " + d.floor + " · Section " + d.section}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          <QuickDates value={due} set={setDue} from={today} />
          <label className="assign-date">
            Due date
            <DateInput value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
          {due && <button type="button" className="link-btn" onClick={() => setDue("")}>Clear due date</button>}
          <p className="assign-note">Covers every trade in this section. Shown on the workers' cards, the Daily assign summary and the daily report.</p>
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="solid">Save</button>
        </footer>
      </form>
    </dialog>
  );
}
// Ask before going ahead (duplicate warnings, etc.). Returns [element, ask].
function useAskFirst() {
  const [q, setQ] = useState(null);
  const el = q && <ConfirmModal {...q} close={() => setQ(null)} />;
  return [el, setQ];
}
const MAX_NAME = 80;
function OneDayModal({ s, d, staff, act, close }) {
  const ref = useRef(null);
  const today = day(new Date());
  const [title, setTitle] = useState(d.title || "");
  const [when, W] = useState(d.when);
  const [crew, C] = useState(d.crew || []);
  const [due, setDue] = useState(d.due || "");
  const [note, setNote] = useState(d.note || "");
  const [err, setErr] = useState("");
  const [asking, ask] = useAskFirst();
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const toggle = (n) => C(crew.includes(n) ? crew.filter((x) => x !== n) : [...crew, n]);
  const fixed = fixedName(title);
  const needs = [
    !title.trim() && "a name",
    title.length > MAX_NAME && "a shorter name (" + MAX_NAME + " characters max)",
    fixed && "a name that isn't a fixed category",
    !crew.length && "at least one person",
  ].filter(Boolean);
  const pickDay = (v) => {
    if (v && v < today) return setErr("Past dates are not allowed. Pick today or a later day.");
    setErr("");
    W(v);
  };
  const save = () => {
    ref.current.close();
    const body = { title: title.trim(), when, crew, due, note };
    if (d.id) act({ op: "oneDayEdit", id: d.id, ...body });
    else act({ op: "oneDay", floor: d.f, section: d.sec, ...body, copyOf: d.copyOf });
  };
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }} onClick={(e) => e.target === ref.current && ref.current.close()}>
      {asking}
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          if (needs.length) return;
          // Same person + same work + same day → ask first. Different people are fine.
          const warn = duplicateWarnings(s, { when, people: crew, excludeId: d.id, oneDay: { title, floor: d.f, section: d.sec } });
          if (warn.length) ask({ title: "Already assigned", message: warn.join("\n") + "\n\nAssign anyway?", yes: "Assign anyway", tone: "neutral", onYes: save });
          else save();
        }}
      >
        <header>
          <div>
            <strong>{d.id ? "Edit one-day task" : d.again ? "Copy to another date" : "Add one-day task"}</strong>
            <small>Level {d.f} · Section {d.sec}{d.ref ? " · " + d.ref : ""}{d.again ? " · copy of " + shortDay(d.from) : ""}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          <label className="assign-date">
            Task name
            <input name="title" required value={title} placeholder="e.g. Clean saw room" onChange={(e) => setTitle(e.target.value)} />
            <span className={"field-count" + (title.length > MAX_NAME ? " over" : "")}>{title.length}/{MAX_NAME}</span>
          </label>
          {fixed ? (
            <p className="assign-error">“{fixed}” is a fixed category. Use Assign on its row in the table instead.</p>
          ) : (
            <p className="assign-note">Short name. Only use a one-day task for work that isn't a fixed category.</p>
          )}
          <p className="assign-label">Date · {shortDay(when)}</p>
          {d.past ? (
            <p className="assign-note">This day has passed, so the date stays the same to keep its history. Use Copy to another date to do it again.</p>
          ) : (
            <>
              <QuickDates value={when} set={pickDay} from={today} />
              <label className="assign-date">
                Or pick any date (today or later)
                <DateInput required value={when} min={today} onChange={(e) => pickDay(e.target.value)} />
              </label>
              {err && <p className="assign-error">{err}</p>}
            </>
          )}
          <p className="assign-label">Assign to</p>
          {staff.map((n) => (
            <label key={n} className="assign-person">
              <input type="checkbox" checked={crew.includes(n)} onChange={() => toggle(n)} />
              <i style={{ background: dot(n) }} />
              <span>{n}</span>
            </label>
          ))}
          <label className="assign-date">
            Due date (optional)
            <DateInput value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
          {due && <button type="button" className="link-btn" onClick={() => setDue("")}>Clear due date</button>}
          {d.copyOf && d.notes > 0 && <p className="assign-note">The {d.notes === 1 ? "note" : d.notes + " notes"} on the original go with the copy.</p>}
          {!d.id && (
            <label className="assign-date">
              First note (optional)
              <input maxLength={300} value={note} placeholder="e.g. Done up to 404" onChange={(e) => setNote(e.target.value)} />
            </label>
          )}
          <p className="assign-note">Shows only on this date. It is not added to the fixed categories and does not carry over.</p>
          {needs.length > 0 && <p className="assign-needs">To save, add {needs.join(" and ")}.</p>}
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="solid" disabled={needs.length > 0}>{d.again ? "Make copy" : "Save"}</button>
        </footer>
      </form>
    </dialog>
  );
}
// ⋮ menu for one job: a sheet of actions. Remove (and anything else marked
// with confirm) asks first. Rendered into <body> so it works inside rows.
function TaskMenu({ title, items }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  const sheet = open && <MenuSheet title={title} items={items.filter(Boolean)} close={() => setOpen(false)}
    pick={(it) => { setOpen(false); if (it.confirm) setConfirming(it); else it.onClick(); }} />;
  const ask = confirming && <ConfirmModal {...confirming.confirm} onYes={confirming.onClick} close={() => setConfirming(null)} />;
  return (
    <>
      <button type="button" className="menu-btn" aria-label={"Actions for " + title} title="Actions" onClick={(e) => { stop(e); setOpen(true); }}>⋮</button>
      {typeof document !== "undefined" && createPortal(<>{sheet}{ask}</>, document.body)}
    </>
  );
}
function MenuSheet({ title, items, close, pick }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="assign-modal menu-sheet" onClose={(e) => { e.stopPropagation(); close(); }}
      onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) ref.current.close(); }}>
      <header>
        <div><strong>{title}</strong></div>
        <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
      </header>
      <div className="menu-items" role="menu">
        {items.map((it) => (
          <button key={it.label} type="button" role="menuitem" className={it.danger ? "danger" : ""} onClick={() => pick(it)}>
            {it.label}
          </button>
        ))}
      </div>
    </dialog>
  );
}
// One-day tasks for one floor section on the selected day.
function OneDayList({ tasks, assign, on, today, onAdd, onAgain, onEdit, onStatus, onRework, onNotes, act, actor }) {
  if (!assign && !tasks.length) return null;
  return (
    <div className="ss-oneday">
      <div className="ss-oneday-head">
        <span>One-day tasks · {on === today ? "today" : shortDay(on)}</span>
        {assign && <button type="button" className="ss-assign" onClick={onAdd}>+ Add one-day task</button>}
      </div>
      {tasks.length ? (
        <ul>
          {tasks.map((t) => {
            const done = t.steps.every((x) => x.done);
            return (
              <li key={t.id}>
                <div className="ss-oneday-row">
                  <span className="ss-oneday-title"><span translate="no">{t.title}</span></span>
                  <NotesButton t={t} act={act} actor={actor} admin={assign} title={t.title} />
                  <span className={"ss-state ss-" + slug(status(t))}>{status(t)}</span>
                  {assign && (
                    <TaskMenu title={t.title} items={[
                      { label: "Edit", onClick: () => onEdit(t) },
                      { label: "Copy to another date", onClick: () => onAgain(t) },
                      { label: done ? "Mark not done" : "Mark done", onClick: () => act({ op: "allSteps", id: t.id, done: !done }) },
                      { label: "Status", onClick: () => onStatus(t) },
                      status(t) === "Completed" && { label: "Reopen for fix", onClick: () => onRework({ job: t, title: t.title }) },
                      { label: "Notes, photos & PDFs", onClick: () => onNotes({ job: t, title: t.title }) },
                      { label: "Remove", danger: true, onClick: () => act({ op: "oneDayRemove", id: t.id }),
                        confirm: { title: "Remove “" + t.title + "”?", message: "On " + shortDay(t.when) + ". It will be taken off everyone's list and that day's history. This can't be undone.", yes: "Remove" } },
                    ]} />
                  )}
                </div>
                <div className="ss-oneday-row">
                  <span className="ss-who">{t.crew.length ? t.crew.map((n) => (
                    <span key={n} className="ss-person"><i style={{ background: dot(n) }} />{n}</span>
                  )) : "Nobody assigned"}</span>
                  {t.due && <span className={"due-chip" + (t.due < today && !done ? " late" : "")}>Due {shortDay(t.due)}</span>}
                </div>
                {t.rework && <p className="job-fix">Fix needed: {t.rework.note}</p>}
                {t.notes?.length > 0 && <p className="task-note"><LatestNote t={t} /></p>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="ss-note">None on this day.</p>
      )}
    </div>
  );
}
// Assign one job for one day. Ticks show who is on it that day.
function AssignModal({ s, t, staff, act, close, on }) {
  const ref = useRef(null);
  const today = day(new Date());
  const past = t.oneDay && t.when < today;
  const start = t.oneDay ? t.when : on && on >= today ? on : today;
  const [when, setWhen] = useState(start);
  const [crew, C] = useState(t.oneDay ? t.crew : crewOn(t, start));
  const [err, setErr] = useState("");
  const [asking, ask] = useAskFirst();
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const W = (v) => {
    if (v < today) return setErr("Past dates are not allowed. Pick today or a later day.");
    setErr("");
    setWhen(v);
    if (!t.oneDay) C(crewOn(t, v));
  };
  const toggle = (n) => C(crew.includes(n) ? crew.filter((x) => x !== n) : [...crew, n]);
  const [reworkAsk, setReworkAsk] = useState(false);
  const save = (rework, reworkFile) => {
    ref.current.close();
    act({ op: "dispatch", id: t.id, when, crew, rework, reworkFile });
  };
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }} onClick={(e) => e.target === ref.current && ref.current.close()}>
      {asking}
      {reworkAsk && <ReworkModal title={t.title} count={1} onReopen={(note, f) => save(note, f)} onPlain={() => save()} close={() => setReworkAsk(false)} />}
      <form
        method="dialog"
        onSubmit={async (e) => {
          e.preventDefault();
          const added = crew.filter((n) => !crewOn(t, when).includes(n));
          const slot = t.unit ? [{ unit: t.unit, category: t.category }] : [];
          const warn = s ? duplicateWarnings(s, { when, people: added, slots: slot, excludeId: t.id }) : [];
          const go = () => (added.length && status(t) === "Completed" && !t.oneDay ? setReworkAsk(true) : save());
          if (warn.length) ask({ title: "Already assigned", message: warn.join("\n") + "\n\nAssign anyway?", yes: "Assign anyway", tone: "neutral", onYes: go });
          else go();
        }}
      >
        <header>
          <div>
            <strong>Assign · {t.unit ? "Unit " + t.unit : t.location || "Site"}</strong>
            <small>{t.title}{t.category && t.category !== t.title ? " · " + t.category : ""}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          <p className="assign-label">{t.oneDay ? "Date (this day only)" : "Work day"} · {shortDay(when)}</p>
          {!past && <QuickDates value={when} set={W} from={today} />}
          <label className="assign-date">
            Or pick any date (today or later)
            <DateInput required disabled={past} value={when} min={today} onChange={(e) => W(e.target.value)} />
          </label>
          {err && <p className="assign-error">{err}</p>}
          {past && <p className="assign-note">This day has passed, so the task stays in its history. Use Copy to another date to do it again.</p>}
          <p className="assign-label">On this job on {shortDay(when)}</p>
          {staff.map((n) => (
            <label key={n} className="assign-person">
              <input type="checkbox" checked={crew.includes(n)} onChange={() => toggle(n)} />
              <i style={{ background: dot(n) }} />
              <span>{n}</span>
            </label>
          ))}
          {!t.oneDay && <p className="assign-note">Ticks are for {shortDay(when)} only. Other days keep their own people.</p>}
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="solid">Save</button>
        </footer>
      </form>
    </dialog>
  );
}
function Late({ n }) {
  return n ? <i className="ss-late" title={n + " job" + (n > 1 ? "s" : "") + " not done from an earlier day"} /> : null;
}
function Fold({ open, className, summary, children }) {
  const [o, setO] = useState(!!open);
  useEffect(() => setO(!!open), [open]);
  return (
    <details className={className} open={o} onToggle={(e) => setO(e.currentTarget.open)}>
      <summary>{summary}</summary>
      {o && children()}
    </details>
  );
}

const SiteTree = memo(function SiteTree({ s, admin, act, actor, jobs, match, card, filtering, filterText = "", assign, on: tableDay, setPick, setDateEdit, setCatEdit, setOneDay, setStatusTask, setScopeStatus, setSecDue, setRework, setNotesFor, expanded }) {
  const actions = (scope) => assign && <RowActions scope={scope} onAssign={setCatEdit} onStatus={setScopeStatus} />;
  // A section's due date covers every trade in it. Supervisors set it on the section row.
  const sectionDue = (f, sec) => {
    const d = s.sectionDue?.[f + "/" + sec];
    if (!assign) return d ? <span className="due-chip">Due {shortDay(d)}</span> : null;
    return (
      <button type="button" className={"ss-assign sec-due" + (d ? " set" : "")} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSecDue({ floor: f, section: sec, due: d || "" }); }}>
        {d ? "Due " + shortDay(d) : "Due date"}
      </button>
    );
  };
  // ⋮ menu for one job (a unit's category, or a level's metal-door category).
  const jobMenu = (scope, job, title) => {
    const done = job && job.steps.every((x) => x.done);
    return (
      <TaskMenu title={title} items={[
        { label: "Assign", onClick: () => setCatEdit(scope) },
        { label: "Status", onClick: () => setScopeStatus(scope) },
        job && { label: done ? "Mark not done" : "Mark all done", onClick: () => act({ op: "allSteps", id: job.id, done: !done }) },
        { label: "Notes, photos & PDFs", onClick: () => setNotesFor({ job, scope, title }) },
        job && status(job) === "Completed" && { label: "Reopen for fix", onClick: () => setRework({ job, title }) },
        job && { label: "Remove job record", danger: true, onClick: () => act({ op: "taskRemove", id: job.id }),
          confirm: { title: "Remove the " + title + " record?", message: "Its people, ticks, status, notes and due date are deleted on every day. The unit stays in the table as not started. This can't be undone.", yes: "Remove" } },
      ]} />
    );
  };
  const shown = jobs.filter(match);
  // While filtering, a typed unit number also shows that unit even with no jobs yet.
  const hitQ = filterText.trim();
  const unitHit = (u) => filtering && /^\d{3,5}$/.test(hitQ) && u === hitQ;
  const today = day(new Date(), s.tz);
  const on = tableDay || today;
  const late = (list) => list.filter((t) => carried(t, today)).length;
  const site = shown.filter((t) => !t.unit && !t.oneDay && !t.common);
  const specs = specsOf(s), bath = bathHwOf(s);
  const oneDays = shown.filter((t) => t.oneDay && t.when === on);
  const metal = metalOf(s);
  return (
    <div className="site-status">
      {floors.map((f) => {
        const fJobs = shown.filter((t) => (t.unit && floor(t.unit) === f) || (t.common && t.floor === f));
        const fCommon = fJobs.filter((t) => t.common);
        const fOne = oneDays.filter((t) => t.floor === f);
        if (filtering && !fJobs.length && !fOne.length && !unitsOn(f).some(unitHit)) return null;
        return (
          <Fold key={f} className="ss-floor" open={filtering || expanded} summary={<>
              <span className="ss-title">Level {f}<Late n={late(fJobs)} />{actions({ floor: f })}</span>
              <small>{fJobs.length ? progress(fJobs) || fJobs.length + " jobs" : "No work yet"}</small>
            </>}>{() => (<>
            {Object.entries(sections).map(([sec, suffixes]) => {
              const sJobs = fJobs.filter((t) => t.unit && section(t.unit) === sec);
              const sOne = fOne.filter((t) => t.section === sec);
              if (filtering && !sJobs.length && !sOne.length && !suffixes.some((x) => unitHit(f + x))) return null;
              const units = suffixes.map((x) => f + x);
              return (
                <Fold key={sec} className="ss-section" open={filtering || expanded} summary={
                    <span className="ss-title">Section {sec}<Late n={late(sJobs)} />{actions({ floor: f, section: sec })}{sectionDue(f, sec)}</span>
                  }>{() => [<OneDayList key="oneday" tasks={sOne} assign={assign} on={on} today={today} act={act} actor={actor} onRework={setRework} onNotes={setNotesFor}
                      onAdd={() => setOneDay({ f, sec, when: on < today ? today : on })}
                      onAgain={(t) => setOneDay({ f, sec, title: t.title, crew: t.crew, due: t.due, copyOf: t.id, notes: t.notes?.length || 0, from: t.when, when: shiftDay(t.when < today ? today : t.when, 1) < today ? today : shiftDay(t.when < today ? today : t.when, 1), again: true })}
                      onEdit={(t) => setOneDay({ f, sec, id: t.id, ref: t.ref, title: t.title, crew: t.crew, due: t.due, note: t.note, when: t.when, past: t.when < today })}
                      onStatus={setStatusTask} />, ...unitCategories.map((c) => {
                    const inCat = (t) => t.kind === "Install" && t.category === c;
                    const cJobs = sJobs.filter(inCat);
                    if (filtering && !cJobs.length && !units.some(unitHit)) return null;
                    // Only units that have this kind of work (e.g. pocket doors) are listed.
                    const cUnits = units.filter((u) => cJobs.some((t) => t.unit === u) || unitSteps(u, c, specs, bath).length);
                    if (!cUnits.length) return null;
                    return (
                      <Fold key={c} className="ss-category" open={filtering || expanded} summary={<>
                          <span className="ss-title">
                            {c}
                            <Late n={late(cJobs)} />
                            {actions({ floor: f, section: sec, category: c })}
                          </span>
                          <span className={"ss-state ss-" + unitState(cJobs).replace(/\s/g, "-").toLowerCase()}>
                            {unitState(cJobs)}{progress(cJobs) && " · " + progress(cJobs)}
                          </span>
                          <span className="ss-meta">
                            <Dates sc={s.schedules?.[[f, sec, c].join("/")]} onEdit={assign ? (sc) => setDateEdit({ f, sec, c, ...sc }) : undefined} />
                          </span>
                        </>}>{() => (
                        <ul className="ss-units">
                          {cUnits.map((u) => {
                            const uJobs = cJobs.filter((t) => t.unit === u);
                            if (filtering && !uJobs.length && !unitHit(u)) return null;
                            if (filtering && hitQ && /^\d{3,5}$/.test(hitQ) && u !== hitQ) return null;
                            const state = unitState(uJobs);
                            const job = uJobs[0];
                            const who = job ? crewOn(job, on) : [];
                            const planned = unitSteps(u, c, specs, bath).length;
                            return (
                              <li key={u}>
                                <Fold open={filtering || expanded} summary={<>
                                    <span className="ss-title">
                                      Unit {u}
                                      {(assign || job?.notes?.length > 0) && <NotesButton t={job} scope={{ floor: f, section: sec, category: c, unit: u }} act={act} actor={actor} admin={assign} title={"Unit " + u + " · " + c} />}
                                      {assign && jobMenu({ floor: f, section: sec, category: c, unit: u }, job, "Unit " + u + " · " + c)}
                                    </span>
                                    <span className={"ss-state ss-" + state.replace(/\s/g, "-").toLowerCase()}>
                                      {state} · {job ? progress(uJobs) : "0 of " + plural(planned, "item")}
                                    </span>
                                    <span className="ss-unit-who">
                                      {who.length ? who.map((n) => <span key={n} className="ss-person"><i style={{ background: dot(n) }} />{n}</span>)
                                        : <span className="ss-none">Nobody on {on === today ? "today" : shortDay(on)}</span>}
                                    </span>
                                    <JobFacts t={job} today={today} act={assign ? act : undefined} />
                                  </>}>{() => <UnitDetail act={act} s={s} u={u} c={c} jobs={uJobs} onPick={assign ? setPick : undefined} />}
                                </Fold>
                              </li>
                            );
                          })}
                        </ul>)}
                      </Fold>
                    );
                  })]}
                </Fold>
              );
            })}
            {(metal[f] > 0 || fCommon.length > 0) && (!filtering || fCommon.length > 0) && (
              <Fold className="ss-section ss-common" open={filtering || expanded} summary={<>
                  <span className="ss-title">Common areas · metal doors<Late n={late(fCommon)} /></span>
                  <small>{metal[f]} metal door{metal[f] === 1 ? "" : "s"} · no section</small>
                </>}>{() => floorCategories.map((c) => {
                  const cJobs = fCommon.filter((t) => t.category === c);
                  if (filtering && !cJobs.length) return null;
                  const state = unitState(cJobs);
                  const job = cJobs[0];
                  const who = job ? crewOn(job, on) : [];
                  return (
                    <Fold key={c} className="ss-category" open={filtering || expanded} summary={<>
                        <span className="ss-title">
                          {c}
                          {(assign || job?.notes?.length > 0) && <NotesButton t={job} scope={{ floor: f, category: c }} act={act} actor={actor} admin={assign} title={"Level " + f + " · " + c} />}
                          {assign && jobMenu({ floor: f, category: c }, job, "Level " + f + " · " + c)}
                        </span>
                        <span className="ss-unit-who">
                          {who.length ? who.map((n) => <span key={n} className="ss-person"><i style={{ background: dot(n) }} />{n}</span>)
                            : <span className="ss-none">Nobody on {on === today ? "today" : shortDay(on)}</span>}
                        </span>
                        <JobFacts t={job} today={today} act={assign ? act : undefined} />
                        <span className={"ss-state ss-" + state.replace(/\s/g, "-").toLowerCase()}>
                          {state}{progress(cJobs) && " · " + progress(cJobs)}
                        </span>
                        <span className="ss-meta">
                          <Dates sc={s.schedules?.[[f, "", c].join("/")]} onEdit={assign ? (sc) => setDateEdit({ f, sec: "", c, ...sc }) : undefined} />
                        </span>
                      </>}>{() => <div className="ss-common-items"><UnitDetail act={act} s={s} u={null} f={f} c={c} jobs={cJobs} onPick={assign ? setPick : undefined} /></div>}
                    </Fold>
                  );
                })}
              </Fold>
            )}
            <div className="ss-body ss-floor-foot">
              <p className="ss-note">{qty(takeoff(s, unitsOn(f)))}</p>
              <MetalEditor f={f} n={metal[f]} admin={admin} act={act} />
            </div>
          </>)}</Fold>
        );
      })}
      {site.length > 0 && (
        <details className="ss-floor" open={filtering || undefined}>
          <summary>
            <span>Site-wide</span>
            <small>{site.length} jobs</small>
          </summary>
          {site.map((task) => <div key={task.id}>{assign && <SupervisorTask task={task} staff={s.staff} act={act} onPick={setPick} />}{card(task)}</div>)}
        </details>
      )}
    </div>
  );
});
// Keep function props stable so the memoized tree skips re-rendering
// when only the page's busy flag or a pop-up changes.
function useStable(fn) {
  const r = useRef(fn);
  r.current = fn;
  return useCallback((...x) => r.current(...x), []);
}
function SiteStatus(props) {
  const act = useStable(props.act),
    card = useStable(props.card),
    match = useStable(props.match);
  const [pick, setPick] = useState(null);
  const [dateEdit, setDateEdit] = useState(null);
  const [catEdit, setCatEdit] = useState(null);
  const [oneDay, setOneDay] = useState(null);
  const [statusTask, setStatusTask] = useState(null);
  const [scopeStatus, setScopeStatus] = useState(null);
  const [secDue, setSecDue] = useState(null);
  const [rework, setRework] = useState(null);
  const [notesFor, setNotesFor] = useState(null);
  const picked = pick && props.jobs.find((t) => t.id === pick.id);
  return (
    <>
      {dateEdit && <DatesModal d={dateEdit} act={props.act} close={() => setDateEdit(null)} />}
      {catEdit && <CategoryAssignModal s={props.s} scope={catEdit} on={props.on} act={act} close={() => setCatEdit(null)} />}
      {scopeStatus && <ScopeStatusModal s={props.s} scope={scopeStatus} act={props.act} close={() => setScopeStatus(null)} />}
      {secDue && <SectionDueModal d={secDue} act={props.act} close={() => setSecDue(null)} />}
      {notesFor && (
        <NotesModal t={notesFor.job && props.jobs.find((x) => x.id === notesFor.job.id)} scope={notesFor.scope} act={props.act} actor={props.actor}
          admin={props.admin} title={notesFor.title} close={() => setNotesFor(null)} />
      )}
      {rework && <ReworkModal title={rework.title} count={1} onReopen={(note, file) => props.act({ op: "rework", id: rework.job.id, note, file })} close={() => setRework(null)} />}
      {picked && <AssignModal s={props.s} t={picked} on={props.on} staff={props.s.staff} act={props.act} close={() => setPick(null)} />}
      {oneDay && <OneDayModal s={props.s} d={oneDay} staff={props.s.staff} act={props.act} close={() => setOneDay(null)} />}
      {statusTask && (
        <StatusModal task={props.jobs.find((t) => t.id === statusTask.id) || statusTask} staff={props.s.staff} act={props.act} close={() => setStatusTask(null)} />
      )}
      <SiteTree {...props} act={act} card={card} match={match} setPick={setPick} setDateEdit={setDateEdit} setCatEdit={setCatEdit} setOneDay={setOneDay} setStatusTask={setStatusTask} setScopeStatus={setScopeStatus} setSecDue={setSecDue} setRework={setRework} setNotesFor={setNotesFor} />
    </>
  );
}
function BathHwEditor({ items, admin, act }) {
  const [rows, R] = useState(Object.entries(items));
  useEffect(() => R(Object.entries(items)), [JSON.stringify(items)]);
  if (!admin) return <p className="ss-note">Per bathroom · unlock Supervisor controls to edit.</p>;
  return (
    <details className="ss-section ss-bath-edit">
      <summary>
        <span>Edit per-bathroom list</span>
        <small>{rows.length} items</small>
      </summary>
    <form
      className="ss-spec"
      onSubmit={(e) => {
        e.preventDefault();
        act({ op: "bathhw", items: Object.fromEntries(rows.filter(([k]) => k.trim())) });
      }}
    >
      {rows.map(([k, n], i) => (
        <label key={i}>
          <input
            value={k}
            placeholder="Item name"
            onChange={(e) => R(rows.map((r, j) => (j === i ? [e.target.value, r[1]] : r)))}
          />
          <input
            type="number"
            min="0"
            max="20"
            inputMode="numeric"
            value={n}
            onChange={(e) => R(rows.map((r, j) => (j === i ? [r[0], e.target.value] : r)))}
          />
        </label>
      ))}
      <button type="button" onClick={() => R([...rows, ["", 1]])}>＋ Add item</button>
      <button className="solid">Save bathroom hardware</button>
    </form>
    </details>
  );
}

// Report page: cleaning & maintenance lines that go on this day's log.
function UpkeepCard({ s, on, actor, admin, act }) {
  const [text, setText] = useState("");
  const notes = s.upkeepNotes?.[on] || [];
  const everyday = upkeepOf(s);
  return (
    <section className="upkeep-card" aria-label="Site cleaning and maintenance">
      <h2>Site Cleaning &amp; Maintenance</h2>
      <ul className="upkeep-list">
        {everyday.map((x, i) => (
          <li key={"e" + i}><span>{x}</span><small>Every day</small></li>
        ))}
        {notes.map((n, i) => (
          <li key={"n" + i}>
            <span>{n.text}</span>
            <small>{n.by}</small>
            {(admin || n.by === actor) && (
              <ConfirmButton title="Remove this note?" message={"“" + n.text + "” will be taken off the " + formatSiteDay(on) + " log."}
                onYes={() => act({ op: "upkeepNoteRemove", on, index: i })} />
            )}
          </li>
        ))}
        {!everyday.length && !notes.length && <li className="upkeep-empty">Nothing logged for this day.</li>}
      </ul>
      <form
        className="upkeep-add"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim()) return;
          if (await act({ op: "upkeepNote", on, text: text.trim() })) setText("");
        }}
      >
        <input aria-label="Add a cleaning or maintenance note" placeholder="e.g. Swept hallway on level 6" maxLength={120}
          value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="solid" disabled={!text.trim()}>Add</button>
      </form>
      <p className="upkeep-help">Notes added here go on {formatSiteDay(on)} only. Supervisors set the everyday items in Supervisor controls.</p>
    </section>
  );
}
// Supervisor: who is assigned what on the chosen day.
const unitTag = (t) => {
  const num = t.unit || (t.oneDay || t.common ? "Lv " + t.floor : "Site");
  const letter = t.unit ? section(t.unit) : t.oneDay ? t.section : "";
  return <span className="tag-unit">{num}{letter && <small>/{letter}</small>}</span>;
};
// One job's checklist for the supervisor: tick or untick items that someone
// missed, or all at once, without leaving the list.
function ItemsSheet({ task, staff, act, close }) {
  const ref = useRef(null);
  const [statusOpen, setStatusOpen] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const t = task;
  const all = t.steps.every((x) => x.done);
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }}
      onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) ref.current.close(); }}>
      {statusOpen && <StatusModal task={t} staff={staff} act={act} close={() => setStatusOpen(false)} />}
      <header>
        <div>
          <strong>{t.unit ? "Unit " + t.unit + " · " : ""}<span translate={t.oneDay ? "no" : undefined}>{t.title}</span></strong>
          <small>{status(t)} · {itemCount([t])}</small>
        </div>
        <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
      </header>
      <div className="assign-body">
        <p className="assign-note">Tap an item to tick or untick it.</p>
        <ul className="items-sheet">
          {t.steps.map((x, i) => (
            <li key={i}>
              <button type="button" className={"items-row" + (x.done ? " on" : "")} aria-pressed={x.done}
                onClick={() => act({ op: "step", id: t.id, index: i, done: !x.done })}>
                <span className="box" aria-hidden="true">{x.done ? "✓" : ""}</span>
                <span>{x.label}{x.problem && <small className="items-problem"> · Problem: {x.problem.note} ({x.problem.by})</small>}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <footer>
        <button type="button" className="footer-left" onClick={() => act({ op: "allSteps", id: t.id, done: !all })}>{all ? "Untick all" : "Tick all"}</button>
        <button type="button" onClick={() => setStatusOpen(true)}>Status</button>
        <button type="button" className="solid" onClick={() => ref.current.close()}>Done</button>
      </footer>
    </dialog>
  );
}
// Jobs in one summary line: tap Status on any to change it right there.
function JobsSheet({ title, tasks, staff, act, close }) {
  const ref = useRef(null);
  const [pick, setPick] = useState(null);
  const [items, setItems] = useState(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="assign-modal" onClose={(e) => { e.stopPropagation(); close(); }}
      onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) ref.current.close(); }}>
      {pick && <StatusModal task={pick} staff={staff} act={act} close={() => setPick(null)} />}
      {items && <ItemsSheet task={tasks.find((x) => x.id === items) || tasks[0]} staff={staff} act={act} close={() => setItems(null)} />}
      <header>
        <div><strong>{title}</strong><small>{plural(tasks.length, "job")} · Items to tick, Status to change</small></div>
        <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
      </header>
      <ul className="jobs-sheet">
        {tasks.map((t) => (
          <li key={t.id}>
            <span className="jobs-sheet-main">
              <b>{t.unit ? "Unit " + t.unit : t.oneDay ? "" : "Level " + t.floor}</b>
              <span translate={t.oneDay ? "no" : undefined}>{t.title}</span>
            </span>
            <span className={"ss-state ss-" + slug(status(t))}>{t.rework ? "Fix needed" : status(t)}</span>
            <span className="jobs-sheet-items">{itemCount([t])}</span>
            <button type="button" className="ss-assign" onClick={() => setItems(t.id)}>Items</button>
            <button type="button" className="ss-assign" onClick={() => setPick(t)}>Status</button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
function DaySummary({ s, on, today, act }) {
  const [line, setLine] = useState(null);
  const { people } = assignedOn(s, on, today);
  // Only people with work that day.
  const rows = Object.entries(people).filter(([, xs]) => xs.length);
  const jobs = new Set(rows.flatMap(([, xs]) => xs).map((x) => x.task.id)).size;
  const done = (xs) => xs.filter((x) => x.state === "Completed").length;
  // One line per section (or per level for common-area work).
  const lines = (xs) => {
    const groups = new Map();
    for (const x of xs) {
      const t = x.task;
      const lv = t.unit ? floor(t.unit) : t.floor || "";
      const sec = t.unit ? section(t.unit) : t.oneDay ? t.section : "";
      // Fixed work: one line per section. Each one-day task gets its own line.
      const key = lv + "/" + sec + (t.oneDay ? "/" + t.id : "");
      if (!groups.has(key)) groups.set(key, { lv, sec, items: new Map(), list: [], oneDay: t.oneDay, key });
      const g = groups.get(key);
      g.list.push(x);
      const name = t.oneDay ? t.title : t.category || t.title;
      if (!g.items.has(name)) g.items.set(name, []);
      if (t.unit) g.items.get(name).push(t.unit);
    }
    return [...groups.values()].sort((a, b) => b.lv.localeCompare(a.lv) || a.sec.localeCompare(b.sec) || (a.oneDay ? 1 : 0) - (b.oneDay ? 1 : 0));
  };
  return (
    <section className="day-assign" aria-label="Daily assign summary">
      {line && act && (
        <JobsSheet title={line.title} tasks={line.tasks.map((t) => s.tasks.find((x) => x.id === t.id)).filter(Boolean)} staff={s.staff} act={act} close={() => setLine(null)} />
      )}
      <div className="day-assign-head">
        <strong>Daily assign summary</strong>
        <small>{plural(jobs, "job")} · {rows.length} {rows.length === 1 ? "person" : "people"} working · {itemCount(rows.flatMap(([, xs]) => xs).map((x) => x.task).filter((t, i, a) => a.indexOf(t) === i)) || "0 items"}</small>
      </div>
      {rows.length ? (
        <ul className="day-assign-people">
          {rows.map(([name, xs]) => (
            <li key={name}>
              <details open>
                <summary>
                  <span className="ss-person"><i style={{ background: dot(name) }} />{name}</span>
                  <span className="day-assign-count">{plural(xs.length, "job")} · {done(xs)} done · {itemCount(xs.map((x) => x.task))}</span>
                </summary>
                <ul className="day-assign-lines">
                  {lines(xs).map((g) => (
                    <li key={g.key} className={act ? "tappable" : ""} role={act ? "button" : undefined} tabIndex={act ? 0 : undefined}
                      onClick={act ? () => setLine({ title: name + " · " + (g.lv ? "Lv " + g.lv : "Site") + (g.sec ? " · " + g.sec : ""), tasks: g.list.map((x) => x.task) }) : undefined}
                      onKeyDown={act ? (e) => e.key === "Enter" && e.currentTarget.click() : undefined}>
                      <b className="day-assign-where">{g.lv ? "Lv " + g.lv : "Site"}{g.sec ? " · " + g.sec : g.lv ? " · common" : ""}</b>
                      <span className="day-assign-what">
                        {g.oneDay && <small className="ref">one-day</small>}
                        {[...g.items].map(([what, units]) => what + (units.length ? " " + units.join(", ") : "")).join(" · ")}
                        {g.list.some((x) => dueOf(s, x.task)) && <span className="due-chip">Due {shortDay(g.list.map((x) => dueOf(s, x.task)).filter(Boolean).sort()[0])}</span>}
                      </span>
                      <small className="day-assign-done">{done(g.list)} of {plural(g.list.length, "job")} done</small>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ss-note">Nobody is assigned on this day.</p>
      )}
    </section>
  );
}
// Site overview: the whole site in one table, with filter buttons. Supervisors
// (controls unlocked) can change any job's status straight from the list.
const OV_STATES = ["Not started", "Unassigned", "Assigned", "In progress", "Blocked", "Fix needed", "Completed"];
// Late trade schedules at the top of the overview; the full list behind one link.
function ScheduleBox({ s, today }) {
  const [all, setAll] = useState(false);
  const { overdue, soon, all: every } = scheduleLines(s, today);
  if (!every.length) return null;
  const late = overdue.length || soon.length;
  return (
    <section className={"sched-box" + (late ? " late" : "")} aria-label="Schedules">
      {overdue.length > 0 && <div className="sched-group overdue"><b>Overdue:</b>{overdue.map((x) => <span key={x}>{x}</span>)}</div>}
      {soon.length > 0 && <div className="sched-group soon"><b>Due soon:</b>{soon.map((x) => <span key={x}>{x}</span>)}</div>}
      <button type="button" className="link-btn" aria-expanded={all} onClick={() => setAll(!all)}>
        {all ? "Hide schedules" : "See all schedules (" + every.length + ")"}
      </button>
      {all && <div className="sched-group">{every.map((x) => <span key={x}>{x}</span>)}</div>}
    </section>
  );
}
function Overview({ s, act, admin, today }) {
  const [state, setState] = useState("");
  const [lv, setLv] = useState("");
  const [trade, setTrade] = useState("");
  const [fixed, setFixed] = useState(false);
  const [who, setWho] = useState("");
  const [limit, setLimit] = useState(60);
  const [pick, setPick] = useState(null);
  const [items, setItems] = useState(null);
  const all = siteJobs(s, today);
  const count = (xs, st) => xs.filter((x) => x.state === st).length;
  const onJob = (x, n) => !!x.t && everyone(x.t).includes(n);
  const match = (x) => (!state || x.state === state) && (!lv || x.floor === lv) && (!trade || x.category === trade) && (!fixed || x.fixes > 0) && (!who || onJob(x, who));
  const rows = all.filter(match);
  const trades = [...new Set(all.map((x) => x.category))];
  const chip = (label, n, on, onClick, tone = "") => (
    <button key={label} type="button" className={"ov-chip" + (on ? " on" : "") + (tone ? " t-" + tone : "")} aria-pressed={on} onClick={onClick}>
      <span>{label}</span><b>{n}</b>
    </button>
  );
  return (
    <div className="overview">
      {pick && (pick.t
        ? <StatusModal task={s.tasks.find((x) => x.id === pick.t.id) || pick.t} staff={s.staff} act={act} close={() => setPick(null)} />
        : <ScopeStatusModal s={s} scope={{ floor: pick.slot.floor || pick.floor, section: pick.slot.unit ? section(pick.slot.unit) : "", category: pick.slot.category, unit: pick.slot.unit || "" }} act={act} close={() => setPick(null)} />)}
      {items && s.tasks.find((x) => x.id === items) && (
        <ItemsSheet task={s.tasks.find((x) => x.id === items)} staff={s.staff} act={act} close={() => setItems(null)} />
      )}
      <ScheduleBox s={s} today={today} />
      <p className="ov-help">Tap a number to show those jobs. Tap again to show all.</p>
      <div className="ov-chips" role="group" aria-label="Status filter">
        {chip("All", all.length, !state && !fixed, () => { setState(""); setFixed(false); })}
        {OV_STATES.map((st) => chip(st, count(all, st), state === st, () => { setState(state === st ? "" : st); setFixed(false); }, slug(st)))}
        {chip("Fixed", all.filter((x) => x.fixes > 0).length, fixed, () => { setFixed(!fixed); setState(""); }, "fixed")}
      </div>
      <div className="ov-table-wrap">
        <table className="ov-table">
          <thead>
            <tr><th>Level</th><th>To do</th><th>In progress</th><th>Blocked</th><th>Fix needed</th><th>Done</th></tr>
          </thead>
          <tbody>
            {floors.map((f) => {
              const xs = all.filter((x) => x.floor === f);
              const todo = xs.filter((x) => ["Not started", "Unassigned", "Assigned"].includes(x.state)).length;
              return (
                <tr key={f} className={lv === f ? "on" : ""} onClick={() => setLv(lv === f ? "" : f)} role="button" tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && setLv(lv === f ? "" : f)}>
                  <th>{"Lv " + f}</th><td>{todo}</td><td>{count(xs, "In progress")}</td><td className={count(xs, "Blocked") ? "warn" : ""}>{count(xs, "Blocked")}</td>
                  <td className={count(xs, "Fix needed") ? "warn" : ""}>{count(xs, "Fix needed")}</td><td>{count(xs, "Completed")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Every filter is a tap: level, trade and person, as well as status above. */}
      <p className="ov-filter-label">Level</p>
      <div className="ov-chips small" role="group" aria-label="Level">
        {chip("All levels", all.length, !lv, () => setLv(""))}
        {floors.map((f) => chip("Lv " + f, all.filter((x) => x.floor === f).length, lv === f, () => setLv(lv === f ? "" : f)))}
      </div>
      <p className="ov-filter-label">Trade</p>
      <div className="ov-chips small" role="group" aria-label="Trade">
        {chip("All trades", all.length, !trade, () => setTrade(""))}
        {trades.map((c) => chip(c, all.filter((x) => x.category === c).length, trade === c, () => setTrade(trade === c ? "" : c)))}
      </div>
      <p className="ov-filter-label">Person</p>
      <div className="ov-chips small" role="group" aria-label="Person">
        {chip("Everyone", all.length, !who, () => setWho(""))}
        {s.staff.map((n) => chip(n, all.filter((x) => onJob(x, n)).length, who === n, () => setWho(who === n ? "" : n)))}
      </div>
      {(state || lv || trade || fixed || who) && (
        <button type="button" className="ov-clear" onClick={() => { setState(""); setLv(""); setTrade(""); setFixed(false); setWho(""); }}>Clear all filters</button>
      )}
      <p className="ov-count">{plural(rows.length, "job")}{state || lv || trade || fixed || who ? " match" : ""}{!admin ? " · unlock Supervisor controls to change status" : ""}</p>
      <ul className="ov-list">
        {rows.slice(0, limit).map((x, i) => {
          const who = x.t ? crewOn(x.t, today) : [];
          return (
            <li key={(x.t?.id || "") + (x.slot?.unit || x.floor) + x.category + i}>
              <div className="ov-main">
                <b>{x.slot?.unit ? "Unit " + x.slot.unit : x.t?.oneDay ? "Lv " + x.floor + " · " + x.section : "Lv " + x.floor}</b>
                <span translate={x.t?.oneDay ? "no" : undefined}>{x.t?.oneDay ? x.t.title : x.category}</span>
              </div>
              <div className="ov-side">
                <span className={"ss-state ss-" + slug(x.state === "Fix needed" ? "Blocked" : x.state)}>{x.state}</span>
                {x.fixes > 0 && <span className="fixed-chip">Fixed ×{x.fixes}</span>}
                {x.t && <span className="ov-items">{itemCount([x.t])}</span>}
                {who.length > 0 && <span className="ov-who">{who.join(", ")}</span>}
                {admin && x.t && <button type="button" className="ss-assign ov-items-btn" onClick={() => setItems(x.t.id)}>Items</button>}
                {admin && <button type="button" className="ss-assign" onClick={() => setPick(x)}>Status</button>}
              </div>
            </li>
          );
        })}
      </ul>
      {rows.length > limit && <button type="button" className="ov-more" onClick={() => setLimit(limit + 60)}>Show more ({rows.length - limit})</button>}
    </div>
  );
}
// Supervisor: the cleaning & maintenance items printed on every day's log.
function UpkeepEditor({ items, act }) {
  const [rows, R] = useState(items);
  useEffect(() => R(items), [JSON.stringify(items)]);
  return (
    <form
      className="upkeep-editor"
      onSubmit={(e) => {
        e.preventDefault();
        act({ op: "upkeep", items: rows.filter((x) => x.trim()) });
      }}
    >
      {rows.map((x, i) => (
        <div key={i} className="upkeep-row">
          <input aria-label={"Everyday item " + (i + 1)} value={x} maxLength={120}
            onChange={(e) => R(rows.map((r, j) => (j === i ? e.target.value : r)))} />
          <button type="button" className="danger" onClick={() => R(rows.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <div className="upkeep-actions">
        <button type="button" onClick={() => R([...rows, ""])}>＋ Add item</button>
        <button type="submit" className="solid">Save everyday items</button>
      </div>
    </form>
  );
}
function StaffRow({ name, jobs, me, act }) {
  const [v, V] = useState(name);
  useEffect(() => V(name), [name]);
  return (
    <li className="staff-row">
      <span className="ss-person">
        <i style={{ background: dot(name) }} />
      </span>
      <input
        value={v}
        disabled={me}
        aria-label={"Name for " + name}
        onChange={(e) => V(e.target.value)}
      />
      {me ? (
        <small className="staff-me">You</small>
      ) : (
        <>
          {v.trim() && v.trim() !== name && (
            <button className="solid" onClick={() => act({ op: "staffRename", from: name, name: v.trim() })}>
              Save
            </button>
          )}
          <ConfirmButton title={"Remove " + name + "?"} yes={"Remove " + name}
            message={"They will be taken off " + jobs + " job" + (jobs === 1 ? "" : "s") + " and can no longer sign in."}
            onYes={() => act({ op: "staffRemove", name })} />
        </>
      )}
    </li>
  );
}
function StaffList({ staff, tasks, actor, act }) {
  return (
    <ul className="staff-list">
      {staff.map((n) => (
        <StaffRow
          key={n}
          name={n}
          me={n === actor}
          jobs={tasks.filter((t) => t.crew.includes(n)).length}
          act={act}
        />
      ))}
    </ul>
  );
}
const matchAll = () => true;
// Filter used by Supervisor controls.
const matcher = (text) => {
  const q = text.trim().toLowerCase();
  return (t) =>
    !q ||
    [
      t.title, t.unit, t.category, t.kind, status(t), everyone(t).join(" "), t.location, taskRef(t), t.note,
      "floor level lv " + (t.oneDay || t.common ? t.floor : floor(t.unit)),
      t.unit ? "section " + section(t.unit) : t.oneDay ? "section " + t.section : "",
      !everyone(t).length ? "unassigned" : "",
    ].join(" ").toLowerCase().includes(q);
};
function Admin({ s, act, today, actor, card }) {
  const d = s.drafts?.[0];
  const [tableDay, setTableDay] = useState(today);
  const [q, setQ] = useState("");
  const [expand, setExpand] = useState({ open: false, key: 0 });
  return (
    <div className="admin">
      <div className="admin-bar">
        <span>Supervisor controls are unlocked</span>
        <button type="button" onClick={() => act({ op: "lock" })}>Lock</button>
      </div>
      <details open>
        <summary>
          Assign work<small>Open a unit to update task status or change its crew</small>
        </summary>
        <div className="admin-assign">
          <DayNav on={tableDay} today={today} set={setTableDay} label="Day shown for one-day tasks" />
          <DaySummary s={s} on={tableDay} today={today} act={act} />
          <div className="table-tools">
            <input aria-label="Find in the table" placeholder="Find a unit, level, trade, person or ID" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="table-tools-buttons">
              <button type="button" onClick={() => setExpand((x) => ({ open: true, key: x.key + 1 }))}>Expand all</button>
              <button type="button" onClick={() => { setQ(""); setExpand((x) => ({ open: false, key: x.key + 1 })); }}>Collapse all</button>
            </div>
          </div>
          <SiteStatus key={expand.key} s={s} admin act={act} actor={actor} jobs={s.tasks} match={q.trim() ? matcher(q) : matchAll} filterText={q} card={card}
            filtering={!!q.trim()} expanded={expand.open} assign on={tableDay} />
        </div>
      </details>
      <details>
        <summary>
          Daily log · Site Cleaning &amp; Maintenance<small>Items that go on every day's report: {upkeepOf(s).join(" · ") || "none"}</small>
        </summary>
        <UpkeepEditor items={upkeepOf(s)} act={act} />
      </details>
      <details>
        <summary>
          Project settings<small>Name and overall deadline</small>
        </summary>
        <Form
          button="Save project"
          submit={(v) => act({ op: "project", ...v })}
        >
          <Field label="Project name">
            <input required name="name" defaultValue={s.name} />
          </Field>
          <Field label="Project deadline">
            <DateInput name="deadline" defaultValue={s.deadline} />
          </Field>
        </Form>
      </details>
      <details>
        <summary>
          Manage staff<small>{s.staff.length} people: {s.staff.join(", ")}</small>
        </summary>
        <StaffList staff={s.staff} tasks={s.tasks} actor={actor} act={act} />
        <Form button="Add person" submit={(v) => act({ op: "staff", ...v })}>
          <Field label="New person">
            <input required name="name" placeholder="Name" />
          </Field>
        </Form>
      </details>
      <details>
        <summary>
          Plan review &amp; task generation<small>Upload a plan and draft jobs</small>
        </summary>
        <p className="admin-help">
          Review the plan manually. Add one line per confirmed job. Leave
          uncertain quantities and door types out until verified.
        </p>
        <FileLink name={d?.file} />
        <Form
          button="Save review draft"
          submit={async (v) =>
            act({
              op: "draft",
              file: (await upload(v.file, "plan")) || d?.file,
              rows: v.rows
                .split("\n")
                .filter((x) => x.trim())
                .map((line) => {
                  const [unit, category, title, steps] = line
                    .split("|")
                    .map((x) => x.trim());
                  return {
                    unit,
                    category,
                    title,
                    steps: (steps || "").split(";").map((x) => x.trim()),
                  };
                }),
            })
          }
        >
          <Field label="Plan PDF, JPG or PNG (optional)">
            <input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg" />
          </Field>
          <Field label="Unit | trade | task | steps separated by semicolons">
            <textarea
              key={d?.id || "new"}
              name="rows"
              rows={5}
              defaultValue={d?.rows
                .map((r) =>
                  [r.unit, r.category, r.title, r.steps.join("; ")].join(" | "),
                )
                .join("\n")}
              placeholder="606 | Door hardware | Strike plate | Fit plate; Check latch"
            />
          </Field>
          <p className="admin-help">Trades: {unitCategories.join(" · ")}</p>
        </Form>
        {d && (
          <>
            <div className="admin-draft">
            <h3>Saved draft · {d.rows.length} jobs</h3>
            {d.rows.map((r, i) => (
              <p key={i}>
                {r.unit} · {r.title} · {r.steps.join(", ")}
              </p>
            ))}
            <button className="solid" onClick={() => act({ op: "publish", draftId: d.id })}>
              Publish reviewed jobs
            </button>
            </div>
          </>
        )}
      </details>
    </div>
  );
}
// Simplified Chinese: swaps English screen text for Chinese as it appears, and
// puts it back when switched to English. Skips the report text (<pre>), inputs,
// and anything marked translate="no" (notes, one-day task names: what people typed).
function useTranslate(lang) {
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : "en";
    if (lang !== "zh") return;
    const touched = new Set();
    const text = new WeakMap();
    const attrs = new WeakMap();
    const busy = new WeakSet();
    const busyAttr = new WeakMap();
    const skip = (el) => !el || !!el.closest('pre, textarea, script, style, [translate="no"]');
    const en = (node) => {
      const r = text.get(node);
      return r && node.nodeValue === r.shown ? r.en : node.nodeValue;
    };
    const put = (node, orig, shown) => {
      text.set(node, { en: orig, shown });
      touched.add(node);
      if (node.nodeValue !== shown) {
        busy.add(node);
        node.nodeValue = shown;
      }
    };
    const doEl = (el) => {
      if (!el || el.nodeType !== 1 || el.closest('script, style, [translate="no"]')) return;
      const kids = skip(el) ? [] : [...el.childNodes];
      const texts = kids.filter((k) => k.nodeType === 3);
      if (texts.length > 1 && kids.length === texts.length) {
        // Text split by React into pieces ("17 jobs", " for ", "Ricky"…): translate as one.
        const ens = texts.map(en);
        const whole = trPadded(ens.join(""));
        if (whole != null) {
          put(texts[0], ens[0], whole);
          texts.slice(1).forEach((k, i) => put(k, ens[i + 1], ""));
        } else texts.forEach((k, i) => put(k, ens[i], trPadded(ens[i]) ?? ens[i]));
      } else texts.forEach((k) => {
        const e = en(k);
        put(k, e, trPadded(e) ?? e);
      });
      for (const a of ["placeholder", "aria-label", "title"]) {
        if (!el.hasAttribute(a) || el.closest('[translate="no"]')) continue;
        const map = attrs.get(el) || {};
        const cur = el.getAttribute(a);
        const orig = map[a] && cur === map[a].shown ? map[a].en : cur;
        const shown = trPadded(orig) ?? orig;
        map[a] = { en: orig, shown };
        attrs.set(el, map);
        touched.add(el);
        if (cur !== shown) {
          busyAttr.set(el, (busyAttr.get(el) || 0) + 1);
          el.setAttribute(a, shown);
        }
      }
    };
    const walk = (node) => {
      if (node.nodeType === 3) return doEl(node.parentElement);
      if (node.nodeType !== 1) return;
      doEl(node);
      node.querySelectorAll("*").forEach(doEl);
    };
    walk(document.body);
    const mo = new MutationObserver((records) => {
      for (const m of records) {
        if (m.type === "characterData") {
          if (busy.has(m.target)) busy.delete(m.target);
          else doEl(m.target.parentElement);
        } else if (m.type === "childList") {
          m.addedNodes.forEach(walk);
          if (m.target.nodeType === 1) doEl(m.target);
        } else if (m.type === "attributes") {
          const k = busyAttr.get(m.target) || 0;
          if (k) busyAttr.set(m.target, k - 1);
          else doEl(m.target);
        }
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "aria-label", "title"] });
    return () => {
      mo.disconnect();
      // Back to English.
      for (const node of touched) {
        if (node.nodeType === 3) {
          const r = text.get(node);
          if (r && node.nodeValue === r.shown) node.nodeValue = r.en;
        } else {
          const map = attrs.get(node) || {};
          for (const [a, r] of Object.entries(map)) if (node.getAttribute(a) === r.shown) node.setAttribute(a, r.en);
        }
      }
    };
  }, [lang]);
}
const LANG_KEY = "sitetrack-lang";
function useLang() {
  const [lang, setLang] = useState("en");
  useEffect(() => {
    let saved = "";
    try { saved = localStorage.getItem(LANG_KEY) || ""; } catch {}
    setLang(pickLang(saved, navigator.languages?.length ? navigator.languages : [navigator.language]));
  }, []);
  const toggle = () => setLang((l) => {
    const next = l === "zh" ? "en" : "zh";
    try { localStorage.setItem(LANG_KEY, next); } catch {}
    return next;
  });
  useTranslate(lang);
  return [lang, toggle];
}
function LangButton({ lang, toggle }) {
  return (
    <button type="button" className="lang-btn" translate="no" onClick={toggle}
      aria-label={lang === "zh" ? "Switch to English" : "切换到中文"} title={lang === "zh" ? "English" : "中文"}>
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm2.9 9H7.1c.2 2.3 1.2 4.3 2.9 5.4 1.7-1.1 2.7-3.1 2.9-5.4ZM5.6 11H4.1a6 6 0 0 0 3.8 4.6A9.4 9.4 0 0 1 5.6 11Zm10.3 0h-1.5c-.2 1.7-.9 3.3-2.3 4.6a6 6 0 0 0 3.8-4.6ZM7.9 4.4A6 6 0 0 0 4.1 9h1.5c.2-1.7.9-3.3 2.3-4.6ZM10 3.6C8.3 4.7 7.3 6.7 7.1 9h5.8c-.2-2.3-1.2-4.3-2.9-5.4Zm2.1.8c1.4 1.3 2.1 2.9 2.3 4.6h1.5a6 6 0 0 0-3.8-4.6Z"/></svg>
      <span>{lang === "zh" ? "EN" : "中文"}</span>
    </button>
  );
}
function FieldMenu({actor, project, tab, navigate, logout, lang, toggleLang}) {
  const drawer = useRef(null);
  const [open, setOpen] = useState(false);
  function close() { drawer.current.close(); }
  return <header className="field-bar">
    <button className="hamburger" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={open}
      onClick={() => { drawer.current.showModal(); setOpen(true); }}>
      <span/><span/><span/>
    </button>
    <strong>Hi, {actor}</strong>
    <LangButton lang={lang} toggle={toggleLang} />
    <dialog ref={drawer} className="field-drawer" aria-label="Site navigation"
      onClose={() => setOpen(false)} onClick={e => { if(e.target === drawer.current && e.clientX >= drawer.current.getBoundingClientRect().right) close(); }}>
      <div className="drawer-title"><strong>{project}</strong><button aria-label="Close menu" onClick={close}>&times;</button></div>
      <nav aria-label="Project navigation">{tabs.map(k =>
        <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => { close(); navigate(k); }}>{menuLabels[k]}</button>
      )}<button onClick={async () => { close(); await logout(); }}>Log me out</button></nav>
    </dialog>
  </header>;
}
export default function Page() {
  const [lang, toggleLang] = useLang();
  const [data, D] = useState(null),
    [actor, A] = useState(""),
    [tab, setTab] = useState("Today"),
    [reportDay, setReportDay] = useState(""),
    [workDay, setWorkDay] = useState(""),
    [copyFeedback, setCopyFeedback] = useState(null),
    [msg, M] = useState(""),
    [busy, B] = useState(false);
  const dataRef = useRef(null),
    waiting = useRef(0);
  const gen = useRef(0),
    pending = useRef(false);
  // light: send the version we have, so the server answers "unchanged" with a few
  // bytes instead of the whole site when nothing changed (keeps database use low).
  async function refresh(light) {
    const have = dataRef.current?.body && dataRef.current.rev != null ? dataRef.current.rev : null;
    const n = ++gen.current,
      r = await fetch("/api/site" + (light && have != null ? "?rev=" + have : ""), { cache: "no-store" }),
      j = await r.json();
    if (!r.ok && !j.locked) throw Error("Board unavailable");
    if (j.unchanged) {
      if (n === gen.current && dataRef.current && dataRef.current.admin !== j.admin) {
        // Supervisor access changed elsewhere: get the full copy.
        return refresh();
      }
      return;
    }
    if (n === gen.current) {
      dataRef.current = j;
      D(j);
    }
  }
  useEffect(() => {
    A(localStorage.getItem("installer-name") || "");
    function poll() {
      // No checking while the screen is hidden; it checks again as soon as it's back.
      if (pending.current || document.visibilityState === "hidden") return;
      refresh(true).catch(() =>
        M("Connection interrupted. Check again before editing."),
      );
    }
    poll();
    const i = setInterval(poll, 4000);
    const back = () => document.visibilityState === "visible" && poll();
    document.addEventListener("visibilitychange", back);
    return () => {
      clearInterval(i);
      document.removeEventListener("visibilitychange", back);
    };
  }, []);
  const queue = useRef(Promise.resolve());
  // The open page is kept in the address (e.g. #overview), so a reload stays on it
  // and the phone's Back button works.
  const T = useCallback((k) => {
    setTab(k);
    try {
      const h = "#" + k.toLowerCase();
      if (location.hash !== h) history.pushState(null, "", k === "Today" ? location.pathname + location.search : h);
    } catch {}
  }, []);
  useEffect(() => {
    const read = () => {
      // The old Site status page (#board) now opens Site overview.
      const old = location.hash.toLowerCase() === "#board";
      if (old) try { history.replaceState(null, "", "#overview"); } catch {}
      const h = old ? "#overview" : location.hash.toLowerCase();
      const k = tabs.find((x) => "#" + x.toLowerCase() === h);
      setTab(k || "Today");
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  // Show the change at once (optimistic), then save in the background, one at a time.
  // Show a change on screen at once.
  function local(a) {
    const cur = dataRef.current;
    if (cur?.body)
      try {
        const body = apply(structuredClone(cur.body), a, actor, !!cur.admin);
        gen.current++;
        dataRef.current = { ...cur, body };
        D(dataRef.current);
      } catch {}
  }
  // Checklist taps are combined: the screen updates on every tap, but the
  // server only gets the net change after taps stop for a moment (so a fast
  // double tap sends nothing, and ten quick ticks send one burst).
  const ticks = useRef(new Map());
  const TICK_OPS = ["step", "allSteps", "setSteps"];
  function flushTicks(id) {
    const ids = id ? [id] : [...ticks.current.keys()];
    for (const k of ids) {
      const p = ticks.current.get(k);
      if (!p) continue;
      clearTimeout(p.timer);
      ticks.current.delete(k);
      const t = dataRef.current?.body?.tasks.find((x) => x.id === k);
      if (!t) continue;
      const final = t.steps.map((x) => x.done);
      const changed = final.map((d, i) => (d !== p.base[i] ? i : -1)).filter((i) => i >= 0);
      if (!changed.length) {
        if (!ticks.current.size && !waiting.current) pending.current = false;
        continue;
      }
      // Whole checklist changed to one value: one request; otherwise one per item.
      if (changed.length === final.length && final.every((d) => d === final[0])) send({ op: "allSteps", id: k, done: final[0] });
      else for (const i of changed) send({ op: "step", id: k, index: i, done: final[i] });
    }
  }
  useEffect(() => {
    // Don't lose taps when the app is closed or hidden.
    const out = () => document.visibilityState === "hidden" && flushTicks();
    window.addEventListener("pagehide", () => flushTicks());
    document.addEventListener("visibilitychange", out);
    return () => document.removeEventListener("visibilitychange", out);
  }, []);
  function act(a) {
    if (TICK_OPS.includes(a.op) && a.id) {
      const t = dataRef.current?.body?.tasks.find((x) => x.id === a.id);
      if (t) {
        let p = ticks.current.get(a.id);
        if (!p) ticks.current.set(a.id, (p = { base: t.steps.map((x) => x.done) }));
        pending.current = true; // no server refresh may undo the taps meanwhile
        local(a);
        clearTimeout(p.timer);
        p.timer = setTimeout(() => flushTicks(a.id), 700);
        return Promise.resolve(true);
      }
    }
    flushTicks(); // anything else saves after pending ticks, in order
    local(a);
    return send(a);
  }
  function send(a) {
    waiting.current++;
    const run = async () => {
      pending.current = true;
      try {
        const r = await fetch("/api/site", {
            method: "POST",
            keepalive: true, // still delivered if the app is closed right after a tap
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...a, actor, rev: dataRef.current?.rev }),
          }),
          j = await r.json();
        if (!r.ok) throw Error(j.error);
        // A save answers with the saved site, so there's nothing to download again.
        if (j.body) dataRef.current = { ...dataRef.current, rev: j.rev, admin: j.admin, demo: j.demo, saved: j.body };
        // Show the server's copy only after the last queued save, so taps don't flicker back.
        if (--waiting.current === 0) {
          pending.current = false;
          if (dataRef.current?.saved) {
            const { saved, ...cur } = dataRef.current;
            // Taps still waiting to be sent stay on screen; the next check picks up the rest.
            if (!ticks.current.size) {
              gen.current++;
              dataRef.current = { ...cur, body: saved };
              D(dataRef.current);
            } else dataRef.current = cur;
          } else await refresh(); // sign-in, unlock or lock
        }
        M("");
        return true;
      } catch (e) {
        waiting.current--;
        pending.current = waiting.current > 0;
        M(e.message);
        refresh().catch(() => {});
        return false;
      }
    };
    return (queue.current = queue.current.then(run, run));
  }
  const choose = (n) => {
    localStorage.setItem("installer-name", n);
    A(n);
    if (!n) T("Today");
    M("");
  };
  const s = data?.body;
  if (s) staffOrder = s.staff;
  const _s = s,
    today = s && day(new Date(), s.tz),
    who = actor;
  const jobs = s?.tasks || [],
    // Only jobs the supervisor set for today; nothing carries over.
    daily = jobs.filter((t) => crewOn(t, today).length),
    card = (t) => <Job key={t.id} t={t} actor={actor} act={act} due={dueOf(s, t)} />;
  const selectedDay = reportDay || today;
  const viewDay = workDay || today;
  const past = tab === "Today" && s && viewDay !== today ? workOn(s, who, viewDay) : [];
  const parts = tab === "Report" && s ? reportParts(s, selectedDay) : { done: "", followUp: "" };
  const dailyLog = parts.done;
  return (
    !data ? (
      <main className="loading" aria-busy="true" aria-label="Loading">
        <span className="spinner" />
      </main>
    ) : (
    <main className={s && !s.staff.includes(actor) ? "identity" : undefined}>
      {s?.staff.includes(actor) ? <FieldMenu lang={lang} toggleLang={toggleLang} actor={actor} project={s.name} tab={tab}
        navigate={k => { T(k); M(""); }}
        logout={async () => { if(await act({op:"lock"})) choose(""); }} /> : (
      <header>
        <b>SiteTrack</b>
        {s && !s.staff.includes(actor) && (
          <>
            <span className="title-credit">powered by Ricky Chan</span>
            <p className="title-slogan"><strong>For finishing installers who don&rsquo;t miss a detail.</strong></p>
          </>
        )}
      </header>
      )}
      <div role="status" className="notice">
        {msg}
      </div>
      {data.locked ? (
        <>
          <h1>Open project</h1>
          <Form button="Enter site" submit={(v) => act({ op: "access", ...v })}>
            <Field label="Site access key">
              <input type="password" name="key" required />
            </Field>
          </Form>
        </>
      ) : !s.staff.includes(actor) ? (
        <div className="identity-layout">
          <section className="project-hero" aria-label="Ravenna and Kingswood Cabinets">
            <img className="project-photo" src="/site/ravenna.jpg" alt="Ravenna seen from Smith Avenue" />
            <div className="project-caption">
              <div><h1><a href="https://nonni.com/properties/ravenna/">Ravenna</a></h1>
              <p>613 Smith Avenue, Coquitlam</p></div>
              <span className="collaboration" aria-label="in collaboration with">&times;</span>
              <img className="partner" src="/site/kingswood.svg" alt="Kingswood Cabinets" />
            </div>
          </section>
          <section className="roster">
            <h2>Who are you?</h2>
            <div className="roster-list">{s.staff.map((n) => (
              <button key={n} onClick={() => choose(n)}>{n}<span aria-hidden="true">&rarr;</span></button>
            ))}</div>
          </section>
        </div>
      ) : (
        <>

          <small>
            {(() => {
              // Show the day being viewed; mention today when it differs.
              const shown = tab === "Today" ? viewDay : tab === "Report" ? selectedDay : today;
              return shown === today ? "Today · " + formatSiteDay(today) : "Viewing " + formatSiteDay(shown) + " · today is " + formatSiteDay(today);
            })()}
            {s.deadline ? " · Project due " + formatSiteDay(s.deadline) : ""}
          </small>
          <h1>{tab === "Today" && viewDay !== today ? "My jobs" : menuLabels[tab]}</h1>
          <fieldset className="content">
            {tab === "Today" && (
              <>
                <DayNav on={viewDay} today={today} label="Choose a day"
                  set={(d) => setWorkDay(d === today ? "" : d)} />
                {viewDay === today ? (
                  <>
                    {(() => {
                      // My progress today: see the results, nothing to fill in.
                      const mine = daily.filter((t) => crewOn(t, today).includes(who));
                      const done = mine.filter((t) => status(t) === "Completed").length;
                      const steps = mine.flatMap((t) => t.steps), ticked = steps.filter((x) => x.done).length;
                      const pct = steps.length ? Math.round((ticked / steps.length) * 100) : 0;
                      return mine.length ? (
                        <div className="my-progress" aria-label="My progress today">
                          <div className="my-progress-top">
                            <strong>{done} of {plural(mine.length, "job")} done</strong>
                            <span>{ticked} of {plural(steps.length, "item")}</span>
                          </div>
                          <div className="my-progress-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: pct + "%" }} /></div>
                        </div>
                      ) : null;
                    })()}
                    {daily.filter((t) => crewOn(t, today).includes(who)).length
                      ? daily.filter((t) => crewOn(t, today).includes(who)).map(card)
                      : <p className="empty">Nothing assigned to you yet for today.</p>}
                  </>
                ) : viewDay > today ? (
                  <>
                    <p className="day-summary">{plural(past.filter((x) => x.assigned).length, "job")} planned so far · view only</p>
                    {past.filter((x) => x.assigned).length ? past.filter((x) => x.assigned).map((x) => <PastJob key={x.task.id} s={s} item={x} planned />) : (
                      <p className="empty">Nothing assigned yet for this day. The supervisor assigns each day's work, so check back later.</p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="day-summary">
                      {past.filter((x) => x.assigned).length} assigned ·{" "}
                      {past.filter((x) => x.facts.state === "Completed").length} completed by end of day
                    </p>
                    {s.reportHistorySince && viewDay < s.reportHistorySince && (
                      <p className="day-summary">Day-by-day history is recorded from {formatSiteDay(s.reportHistorySince)}. Earlier days show what survives in the records.</p>
                    )}
                    {past.length ? past.map((x) => <PastJob key={x.task.id} s={s} item={x} />) : (
                      <p className="empty">Nothing was assigned to you or completed by you on this day.</p>
                    )}
                  </>
                )}
              </>
            )}
            {tab === "Overview" && <Overview s={s} act={act} admin={data.admin} today={today} />}
            {tab === "Materials" && (
              <div className="site-status materials">
                <Takeoff s={s} admin={data.admin} act={act} open />
              </div>
            )}
            {tab === "Dispatch" && (
              <>
                <p>Today’s assignments · {plural(daily.length, "job")} · same count as the supervisor's Daily assign summary</p>
                {s.staff.filter((n) => daily.some((t) => crewOn(t, today).includes(n))).map((n) => {
                  const mine = daily.filter((t) => crewOn(t, today).includes(n));
                  return (
                    <article key={n}>
                      <h3>{n} · {plural(mine.length, "job")}, {mine.filter((t) => status(t) === "Completed").length} done</h3>
                      {mine.map((t) => (
                        <p key={t.id}>
                          {t.unit ? "Unit " + t.unit + " · " : ""}{t.title}
                        </p>
                      ))}
                    </article>
                  );
                })}
                {!daily.length && <p className="empty">Nobody is assigned for today yet.</p>}
              </>
            )}
            {tab === "Report" && (
              <>
                <DayNav on={selectedDay} today={today} max={today} label="Report day"
                  set={(d) => setReportDay(d >= today ? "" : d)} />
                <label>Report date
                  <DateInput max={today} value={selectedDay} onChange={(e) => {
                    if (e.target.validity.valid && e.target.value <= today) setReportDay(e.target.value);
                  }} />
                </label>
                {selectedDay < today && (!s.reportHistorySince || selectedDay < s.reportHistorySince) &&
                  <p>Historical assignments and progress are based on surviving project records.</p>}
                <section className="report-card" aria-label="Work done">
                  <h2>Work done &amp; cleaning</h2>
                  <p className="report-hint">This is the report to send.</p>
                  <pre translate="no">{dailyLog}</pre>
                  <div className="log-actions">
                    <button type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(dailyLog);
                          setCopyFeedback({ log: dailyLog, message: "Report copied" });
                        } catch {
                          setCopyFeedback({ log: dailyLog, message: "Select the report text and copy it manually." });
                        }
                      }}
                    >
                      Copy report
                    </button>
                    {typeof navigator.share === "function" && <button type="button" onClick={async () => {
                      try {
                        await navigator.share({ text: dailyLog });
                      } catch (error) {
                        if (error.name !== "AbortError")
                          setCopyFeedback({ log: dailyLog, message: "Sharing unavailable. Use Copy report." });
                      }
                    }}>Share</button>}
                  </div>
                  <span role="status">{copyFeedback?.log === dailyLog ? copyFeedback.message : ""}</span>
                </section>
                <UpkeepCard s={s} on={selectedDay} actor={actor} admin={data.admin} act={act} />
                <section className="report-card report-follow" aria-label="Follow-up">
                  <h2>Blocked, not finished &amp; by person</h2>
                  {parts.followUp
                    ? <pre translate="no">{parts.followUp.split("\n").slice(2).join("\n")}</pre>
                    : <p className="empty">Nothing blocked or unfinished, and nobody assigned this day.</p>}
                </section>

              </>
            )}
            {tab === "Supervisor" && (
              <p className="agent-note" data-agent-rules="/agent-rules.md" data-agent-guide="/agent-guide.md">
                <strong>AI agents:</strong> read the <a href="/agent-guide">app guide</a> and the <a href="/agent-rules">assigning rules</a> before assigning any work.
              </p>
            )}
            {tab === "Supervisor" &&
              (data.admin ? (
                <Admin s={s} act={act} today={today} actor={actor} card={card} />
              ) : (
                <Form
                  button="Unlock controls"
                  submit={(v) => act({ op: "unlock", ...v })}
                >
                  <Field label="Supervisor key">
                    <input type="password" name="key" required />
                  </Field>
                </Form>
              ))}
          </fieldset>
        </>
      )}
    </main>
    )
  );
}
