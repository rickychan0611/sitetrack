"use client";
import { useState, useEffect, useRef, useCallback, memo } from "react";
import {
  apply,
  categories,
  sections,
  layouts,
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
  report,
  shiftDay,
  formatSiteDay,
  taskStatuses,
  automaticStatus,
  day,
} from "../lib/site.mjs";
const tabs = ["Today", "Board", "Materials", "Add", "Dispatch", "Report", "Supervisor"];
const menuLabels = {
  Today: "My jobs for today",
  Board: "Site status",
  Materials: "Materials and room type",
  Add: "Add work",
  Dispatch: "Who is doing what today",
  Report: "Send today’s report",
  Supervisor: "Supervisor controls",
};
const path = (n) => "/api/files?name=" + encodeURIComponent(n);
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
async function upload(file, kind) {
  if (!file?.size) return "";
  const f = new FormData();
  f.set("file", file);
  f.set("kind", kind);
  const r = await fetch("/api/files", { method: "POST", body: f });
  if (!r.ok) throw Error(await r.text());
  return (await r.json()).path;
}
function Job({ t, actor, act }) {
  const mine = t.crew.includes(actor);
  return (
    <article>
      <div className="job-head">
        <span className="job-unit">{t.unit || "Site"}</span>
        <span className="job-title">
          <h3>{t.title}</h3>
          <small>
            {t.unit ? "Section " + section(t.unit) + " · " : ""}
            {t.kind}
          </small>
        </span>
      </div>
      {(t.location || t.note) && (
        <p>
          {[t.location, t.note].filter(Boolean).join(" · ")}
        </p>
      )}
      {carried(t, day(new Date())) && (
        <p className="carried">
          <i /> Not done · from {new Date(t.when + "T12:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" })}
        </p>
      )}
      <p>
        {status(t)}{t.statusOverride && " (Supervisor override)"} · {t.crew.join(", ") || "Open to claim"} · {t.when}
      </p>
      {status(t) === "Blocked" && (
        <p role="status">
          Blocked · {t.statusOverride?.reason || t.block?.note || "No reason recorded"} <FileLink name={t.block?.photo} />
        </p>
      )}
      <FileLink name={t.photo} />
      <div className="steps">
        {t.steps.map((x, i) => (
          <div key={i} className={"step" + ((x.rejectedBy || []).includes(actor) ? " rejected" : "")}>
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
            {mine && (
              <button
                type="button"
                className="step-reject"
                onClick={() =>
                  act({ op: "reject", id: t.id, index: i, rejected: !(x.rejectedBy || []).includes(actor) })
                }
              >
                {(x.rejectedBy || []).includes(actor) ? "Undo" : "Reject"}
              </button>
            )}
          </div>
        ))}
      </div>
      {!mine && (
        <button onClick={() => act({ op: "join", id: t.id })}>
          {t.crew.length ? "Join as helper" : "Claim job"}
        </button>
      )}
      {mine &&
        (t.block ? (
          <button onClick={() => act({ op: "resolve", id: t.id })}>
            Resolve blocker
          </button>
        ) : (
          <details>
            <summary>Report blocker</summary>
            <Form
              button="Save blocker"
              submit={async (v) =>
                act({
                  op: "block",
                  id: t.id,
                  note: v.note,
                  photo: await upload(v.photo, "photo"),
                })
              }
            >
              <Field label="Reason">
                <input name="note" placeholder="Missing material" />
              </Field>
              <Photo />
            </Form>
          </details>
        ))}
    </article>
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
function MapPick({ set }) {
  return (
    <fieldset>
      <legend>A1 schematic · verify orientation on site</legend>
      <div className="map">
        {["Living room", "Bedroom", "Entry", "Bath"].map((room) => (
          <div className="room" key={room}>
            <strong>{room}</strong>
            <div>
              {[
                "Top wall",
                "Left wall",
                "Door opening",
                "Right wall",
                "Bottom wall",
              ].map((x, i) => (
                <button
                  type="button"
                  className={"side s" + i}
                  key={x}
                  onClick={() => set(room + " / " + x)}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
const OTHER = "Punch & extra work";
function progress(list) {
  if (list.some((t) => t.statusOverride)) return list.filter((t) => status(t) === "Completed").length + "/" + list.length + " jobs complete";
  const steps = list.flatMap((t) => t.steps);
  return steps.length ? steps.filter((x) => x.done).length + "/" + steps.length : "";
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
      <span>Metal doors (hallway, stairs{f === "1" ? ", entrance" : ""})</span>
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
        <h4>Hardware</h4>
        <Counts rows={t.hw} />
        <h4>Bathroom hardware · {t.baths} bathrooms</h4>
        <Counts rows={t.bathHw} />
        <BathHwEditor items={bathHwOf(s)} admin={admin} act={act} />
        <h4>Casing &amp; sills</h4>
        <Counts
          rows={{
            "Door casings (inside + outside)": t.casings,
            "Window sills": t.sills,
            "Metal doors (common areas)": metalTotal,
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

function UnitDetail({ s, u, c, jobs, onPick, act }) {
  const sp = specsOf(s)[unitType(u)];
  if (!sp) return null;
  const doors = doorTypes.filter((t) => sp.doors[t.key]);
  const steps = jobs.flatMap((t) =>
    t.steps.map((x) => ({
      ...x,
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
  else if (c === "Hardware") {
    rows = doors.map((t) => ({
      key: t.key,
      label: t.label + " · " + Object.entries(t.hw).map(([h, k]) => (k > 1 ? k + " " : "") + h).join(" + "),
      qty: sp.doors[t.key],
      step: find((l) => l.endsWith("· " + t.label)),
    }));
    rows.push(
      ...Object.entries(bathHwOf(s)).map(([h, k]) => ({
        key: h,
        label: h + " · bathroom",
        qty: k * (sp.baths ?? 1),
      })),
    );
  } else if (c === "Window sill")
    rows = Array.from({ length: sp.sills }, (_, i) => ({
      key: i,
      label: "Sill " + (i + 1),
      qty: 1,
      step: find((l) => l === "Sill " + (i + 1)),
    }));
  else
    rows = steps.map((x, i) => ({ key: i, label: x.name, qty: "", step: (used.add(x), x) }));
  const extra = steps.filter((x) => !used.has(x));
  return (
    <>
    {!onPick && jobs.filter((t) => t.statusOverride).map((t) => <p key={t.id}>{t.title} · {status(t)} (Supervisor override)</p>)}
    {onPick && jobs.map((task) => <SupervisorTask key={JSON.stringify([task.id, task.statusOverride])} task={task} staff={s.staff} act={act} onPick={onPick} />)}
    <ul className="ss-items">
      {[...rows, ...extra.map((x, i) => ({ key: "x" + i, label: x.name, qty: "", step: x }))].map((r) => (
        <li
          key={r.key}
          className={(r.step?.done ? "done" : r.step?.block ? "blocked" : "") + (onPick && r.step ? " pickable" : "")}
          onClick={onPick && r.step ? () => onPick(r.step.task) : undefined}
          role={onPick && r.step ? "button" : undefined}
          tabIndex={onPick && r.step ? 0 : undefined}
        >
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
          </span>
        </li>
      ))}
    </ul>
    </>
  );
}
// Mock-up dates until real schedules are entered: floors run 6 → 1,
// sections A–D stagger by 2 days, categories follow each other.
const MOCK_LEN = { "Door casing": 4, "Window sill": 3, Baseboard: 4, Hardware: 3 };
function mockDates(f, sec, c) {
  const iso = (d) => d.toISOString().slice(0, 10);
  let start = Date.parse("2026-12-01") + ((6 - Number(f)) * 14 + "ABCD".indexOf(sec) * 2) * 86400000;
  for (const k of categories) {
    if (k === c) break;
    start += MOCK_LEN[k] * 86400000;
  }
  return { start: iso(new Date(start)), end: iso(new Date(start + (MOCK_LEN[c] - 1) * 86400000)) };
}
function Dates({ sc, onEdit }) {
  if (!sc) return <span className="ss-dates">Not started</span>;
  const n = Math.round((Date.parse(sc.end) - Date.parse(sc.start)) / 86400000) + 1;
  const fmt = (d) => new Date(d + "T12:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <span className="ss-dates">
      {fmt(sc.start)} → {fmt(sc.end)} · {n} day{n === 1 ? "" : "s"}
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
    <dialog ref={ref} className="assign-modal" onClose={close} onClick={(e) => e.target === ref.current && ref.current.close()}>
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
            <small>Floor {d.f} · Section {d.sec}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          <div className="field-row">
            <label className="assign-date">
              Start date
              <input type="date" required value={start} onChange={(e) => S(e.target.value)} />
            </label>
            <label className="assign-date">
              End date
              <input type="date" required min={start} value={end} onChange={(e) => E(e.target.value)} />
            </label>
          </div>
          <p className="assign-note">{n > 0 ? n + " day" + (n === 1 ? "" : "s") : "End date must be on or after the start date"}</p>
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="solid" disabled={n < 1}>Save</button>
        </footer>
      </form>
    </dialog>
  );
}
function CategoryAssignModal({ d, staff, act, close }) {
  const ref = useRef(null);
  // Per person: "all" (on every unit), "none", or "some" (left as is).
  const init = Object.fromEntries(
    staff.map((n) => {
      const k = d.tasks.filter((t) => t.crew.includes(n)).length;
      return [n, k && k === d.units.length && d.tasks.length === d.units.length ? "all" : k ? "some" : "none"];
    }),
  );
  const [st, S] = useState(init);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="assign-modal" onClose={close} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          const add = staff.filter((n) => st[n] === "all" && init[n] !== "all");
          const remove = staff.filter((n) => st[n] === "none" && init[n] !== "none");
          ref.current.close();
          if (add.length || remove.length)
            act({ op: "assignCategory", floor: d.f, section: d.sec, category: d.c, add, remove, unit: d.units.length === 1 ? d.units[0] : undefined });
        }}
      >
        <header>
          <div>
            <strong>Assign · {d.units.length > 1 ? d.c : "Unit " + d.units[0] + " · " + d.c}</strong>
            <small>Floor {d.f} · Section {d.sec} · {d.units.length > 1 ? "units " + d.units.join(", ") : "Unit " + d.units[0]}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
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
              {st[n] === "some" && <small className="assign-some">some units</small>}
            </label>
          ))}
          <p className="assign-note">{d.units.length > 1 ? "Ticked people are put on every unit and item in this category. Unticked people are taken off." : "Ticked people are put on every item in this unit. Unticked people are taken off."}</p>
        </div>
        <footer>
          <button type="button" onClick={() => ref.current.close()}>Cancel</button>
          <button className="solid">Save</button>
        </footer>
      </form>
    </dialog>
  );
}
function AssignModal({ t, staff, act, close }) {
  const ref = useRef(null);
  const [crew, C] = useState(t.crew);
  const [when, W] = useState(t.when);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const toggle = (n) => C(crew.includes(n) ? crew.filter((x) => x !== n) : [...crew, n]);
  return (
    <dialog ref={ref} className="assign-modal" onClose={close} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <form
        method="dialog"
        onSubmit={async (e) => {
          e.preventDefault();
          ref.current.close();
          act({ op: "dispatch", id: t.id, when, crew });
        }}
      >
        <header>
          <div>
            <strong>Assign · Unit {t.unit || "Site"}</strong>
            <small>{t.title}{t.category && t.category !== t.title ? " · " + t.category : ""}</small>
          </div>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </header>
        <div className="assign-body">
          {staff.map((n) => (
            <label key={n} className="assign-person">
              <input type="checkbox" checked={crew.includes(n)} onChange={() => toggle(n)} />
              <i style={{ background: dot(n) }} />
              <span>{n}</span>
            </label>
          ))}
          <label className="assign-date">
            Work date
            <input type="date" required value={when} onChange={(e) => W(e.target.value)} />
          </label>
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

const SiteTree = memo(function SiteTree({ s, admin, act, jobs, match, card, filtering, assign, setPick, setDateEdit, setCatEdit }) {
  const shown = jobs.filter(match);
  const today = day(new Date(), s.tz);
  const late = (list) => list.filter((t) => carried(t, today)).length;
  const site = shown.filter((t) => !t.unit);
  const metal = metalOf(s);
  return (
    <div className="site-status">
      {floors.map((f) => {
        const fJobs = shown.filter((t) => t.unit && floor(t.unit) === f);
        if (filtering && !fJobs.length) return null;
        return (
          <Fold key={f} className="ss-floor" open={filtering} summary={<>
              <span className="ss-title">Floor {f}<Late n={late(fJobs)} /></span>
              <small>{fJobs.length ? progress(fJobs) || fJobs.length + " jobs" : "No work yet"}</small>
            </>}>{() => (<>
            {Object.entries(sections).map(([sec, suffixes]) => {
              const sJobs = fJobs.filter((t) => section(t.unit) === sec);
              if (filtering && !sJobs.length) return null;
              const units = suffixes.map((x) => f + x);
              return (
                <Fold key={sec} className="ss-section" open={filtering} summary={
                    <span className="ss-title">Section {sec}<Late n={late(sJobs)} /></span>
                  }>{() => [...categories, OTHER].map((c) => {
                    const inCat = (t) =>
                      c === OTHER ? t.kind !== "Install" : t.kind === "Install" && t.category === c;
                    const cJobs = sJobs.filter(inCat);
                    if (filtering && !cJobs.length) return null;
                    if (c === OTHER && !cJobs.length) return null;
                    return (
                      <Fold key={c} className="ss-category" open={filtering} summary={<>
                          <span className="ss-title">
                            {c}
                            <Late n={late(cJobs)} />
                            {assign && c !== OTHER && (
                              <button
                                type="button"
                                className="ss-assign"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setCatEdit({ f, sec, c, units });
                                }}
                              >
                                Assign
                              </button>
                            )}
                          </span>
                          <span className={"ss-state ss-" + unitState(cJobs).replace(/\s/g, "-").toLowerCase()}>
                            {unitState(cJobs)}{progress(cJobs) && " · " + progress(cJobs)}
                          </span>
                          <span className="ss-meta">
                            {c !== OTHER && <Dates sc={s.schedules?.[[f, sec, c].join("/")] || mockDates(f, sec, c)} onEdit={assign ? (sc) => setDateEdit({ f, sec, c, ...sc }) : undefined} />}
                          </span>
                        </>}>{() => (
                        <ul className="ss-units">
                          {units.map((u) => {
                            const uJobs = cJobs.filter((t) => t.unit === u);
                            if (filtering && !uJobs.length) return null;
                            const state = c === OTHER && !uJobs.length ? "None" : unitState(uJobs);
                            return (
                              <li key={u}>
                                <Fold open={filtering} summary={<>
                                    <span className="ss-title">
                                      Unit {u}
                                      <Late n={late(uJobs)} />
                                      {assign && c !== OTHER && (
                                        <button
                                          type="button"
                                          className="ss-assign"
                                          onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setCatEdit({ f, sec, c, units: [u] });
                                          }}
                                        >
                                          Assign
                                        </button>
                                      )}
                                    </span>
                                    <span className={"ss-state ss-" + state.replace(/\s/g, "-").toLowerCase()}>
                                      {state} {progress(uJobs) && "· " + progress(uJobs)}
                                    </span>
                                  </>}>{() => <UnitDetail act={act} s={s} u={u} c={c} jobs={uJobs} onPick={assign ? setPick : undefined} />}
                                </Fold>
                              </li>
                            );
                          })}
                        </ul>)}
                      </Fold>
                    );
                  })}
                </Fold>
              );
            })}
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
  const picked = pick && props.jobs.find((t) => t.id === pick.id);
  return (
    <>
      {dateEdit && <DatesModal d={dateEdit} act={props.act} close={() => setDateEdit(null)} />}
      {catEdit && (
        <CategoryAssignModal
          d={{ ...catEdit, tasks: props.jobs.filter((t) => t.kind === "Install" && t.category === catEdit.c && catEdit.units.includes(t.unit)) }}
          staff={props.s.staff}
          act={act}
          close={() => setCatEdit(null)}
        />
      )}
      {picked && <AssignModal t={picked} staff={props.s.staff} act={props.act} close={() => setPick(null)} />}
      <SiteTree {...props} act={act} card={card} match={match} setPick={setPick} setDateEdit={setDateEdit} setCatEdit={setCatEdit} />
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

function AddWork({ act, open }) {
  const [kind, K] = useState("Punch"),
    [unit, U] = useState(""),
    [loc, L] = useState("");
  return (
    <details open={open}>
      <summary>＋ Punch item or extra work</summary>
      <Form
        button="Create job"
        submit={async (v) => {
          const ok = await act({
            op: kind === "Punch" ? "punch" : "extra",
            ...v,
            unit,
            location: loc,
            photo: await upload(v.photo, "photo"),
          });
          if (ok) {
            U("");
            L("");
          }
          return ok;
        }}
      >
        <Field label="Work type">
          <Options
            items={["Punch", "Extra"]}
            value={kind}
            onChange={(e) => K(e.target.value)}
          />
        </Field>
        {kind === "Extra" && (
          <Field label="Extra category">
            <Options
              name="category"
              items={["Cleaning", "Moving stock", "Custom"]}
            />
          </Field>
        )}
        <Field label="Unit">
          <input
            inputMode="numeric"
            required={kind === "Punch"}
            value={unit}
            onChange={(e) => {
              U(e.target.value);
              L("");
            }}
          />
        </Field>
        {kind === "Punch" && layouts[unit] && <MapPick set={L} />}
        <Field label="Location · room, wall, door or stock route">
          <input required value={loc} onChange={(e) => L(e.target.value)} />
        </Field>
        <Field label="Action required">
          <input required name="title" />
        </Field>
        <Field label="Note">
          <input name="note" />
        </Field>
        <Photo />
      </Form>
    </details>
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
          <button
            className="danger"
            onClick={() => {
              if (confirm("Remove " + name + "? They will be taken off " + jobs + " jobs."))
                act({ op: "staffRemove", name });
            }}
          >
            Remove
          </button>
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
function Admin({ s, act, today, actor, card }) {
  const d = s.drafts?.[0];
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
          <SiteStatus s={s} admin act={act} jobs={s.tasks} match={matchAll} card={card} filtering={false} assign />
        </div>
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
            <input type="date" name="deadline" defaultValue={s.deadline} />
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
              placeholder="606 | Hardware | Strike plate | Fit plate; Check latch"
            />
          </Field>
          <p className="admin-help">Trades: {categories.join(" · ")}</p>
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
function FieldMenu({actor, project, tab, navigate, logout}) {
  const drawer = useRef(null);
  const [open, setOpen] = useState(false);
  function close() { drawer.current.close(); }
  return <header className="field-bar">
    <button className="hamburger" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={open}
      onClick={() => { drawer.current.showModal(); setOpen(true); }}>
      <span/><span/><span/>
    </button>
    <strong>Hi, {actor}</strong>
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
  const [data, D] = useState(null),
    [actor, A] = useState(""),
    [tab, T] = useState("Today"),
    [reportDay, setReportDay] = useState(""),
    [copyFeedback, setCopyFeedback] = useState(null),
    [filter, F] = useState(""),
    [msg, M] = useState(""),
    [busy, B] = useState(false);
  const dataRef = useRef(null),
    waiting = useRef(0);
  const gen = useRef(0),
    pending = useRef(false);
  async function refresh() {
    const n = ++gen.current,
      r = await fetch("/api/site", { cache: "no-store" }),
      j = await r.json();
    if (!r.ok && !j.locked) throw Error("Board unavailable");
    if (n === gen.current) {
      dataRef.current = j;
      D(j);
    }
  }
  useEffect(() => {
    A(localStorage.getItem("installer-name") || "");
    function poll() {
      if (pending.current) return;
      refresh().catch(() =>
        M("Connection interrupted. Check again before editing."),
      );
    }
    poll();
    const i = setInterval(poll, 4000);
    return () => clearInterval(i);
  }, []);
  const queue = useRef(Promise.resolve());
  // Show the change at once (optimistic), then save in the background, one at a time.
  function act(a) {
    const cur = dataRef.current;
    if (cur?.body)
      try {
        const body = apply(structuredClone(cur.body), a, actor, !!cur.admin);
        gen.current++;
        dataRef.current = { ...cur, body };
        D(dataRef.current);
      } catch {}
    waiting.current++;
    const run = async () => {
      pending.current = true;
      try {
        const r = await fetch("/api/site", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...a, actor, rev: dataRef.current?.rev }),
          }),
          j = await r.json();
        if (!r.ok) throw Error(j.error);
        dataRef.current = { ...dataRef.current, rev: j.rev };
        // Reload from the server only after the last queued save, so taps don't flicker back.
        if (--waiting.current === 0) {
          pending.current = false;
          await refresh();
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
    T("Today");
    M("");
  };
  const s = data?.body;
  if (s) staffOrder = s.staff;
  const _s = s,
    today = s && day(new Date(), s.tz),
    who = actor;
  const jobs = s?.tasks || [],
    updatedToday = new Set(s?.events.filter((e) => e.op === "supervisorStatus" && e.day === today).map((e) => e.id)),
    daily = jobs.filter((t) => t.when === today || carried(t, today) || updatedToday.has(t.id)),
    card = (t) => <Job key={t.id} t={t} actor={actor} act={act} />;
  const selectedDay = reportDay || today;
  const dailyLog = tab === "Report" && s ? report(s, selectedDay) : "";
  const match = (t) =>
    [
      t.title,
      t.unit,
      t.category,
      t.kind,
      status(t),
      t.crew.join(" "),
      "floor " + floor(t.unit),
      "section " + section(t.unit),
      !t.crew.length ? "unassigned" : "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(filter.toLowerCase());
  return (
    !data ? (
      <main className="loading" aria-busy="true" aria-label="Loading">
        <span className="spinner" />
      </main>
    ) : (
    <main className={s && !s.staff.includes(actor) ? "identity" : undefined}>
      {s?.staff.includes(actor) ? <FieldMenu actor={actor} project={s.name} tab={tab}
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
            {today}
            {s.deadline ? " · PROJECT DUE " + s.deadline : ""}
          </small>
          <h1>{menuLabels[tab]}</h1>
          <fieldset className="content">
            {tab === "Today" && (
              <>
                <p>
                  {daily.filter((t) => t.crew.includes(who)).length} jobs for{" "}
                  {who}
                </p>
                {daily.filter((t) => t.crew.includes(who)).map(card)}
              </>
            )}
            {tab === "Materials" && (
              <div className="site-status materials">
                <Takeoff s={s} admin={data.admin} act={act} open />
              </div>
            )}
            {tab === "Add" && <AddWork act={act} open />}
            {tab === "Board" && (
              <>
                <Field label="Filter board">
                  <input
                    placeholder="Unit, floor, section, trade, person or status"
                    value={filter}
                    onChange={(e) => F(e.target.value)}
                  />
                </Field>
                {Object.entries(s.schedules).map(([k, v]) => (
                  <p key={k}>
                    {k} · {v.start} → {v.end}{" "}
                    {v.end < today
                      ? "· Overdue"
                      : (Date.parse(v.end) - Date.parse(today)) / 86400000 <= 2
                        ? "· Due soon"
                        : ""}
                  </p>
                ))}
                <SiteStatus s={s} admin={data.admin} act={act} jobs={jobs} match={match} filterText={filter} card={card} filtering={!!filter.trim()} />
              </>
            )}
            {tab === "Dispatch" && (
              <>
                <p>Today’s assignments · {daily.length} jobs</p>
                {[...s.staff, "Unassigned"].map((n) => (
                  <article key={n}>
                    <h3>{n}</h3>
                    {daily
                      .filter((t) =>
                        n === "Unassigned"
                          ? !t.crew.length
                          : t.crew.includes(n),
                      )
                      .map((t) => (
                        <p key={t.id}>
                          {t.unit} · {t.title}
                        </p>
                      ))}
                  </article>
                ))}
              </>
            )}
            {tab === "Report" && (
              <>
                <div className="log-navigation">
                  <button type="button" aria-label="Previous day" onClick={() => setReportDay(shiftDay(selectedDay, -1))}>←</button>
                  <strong>{formatSiteDay(selectedDay)}</strong>
                  <button type="button" aria-label="Next day" disabled={selectedDay >= today}
                    onClick={() => setReportDay(shiftDay(selectedDay, 1))}>→</button>
                </div>
                <div className="log-actions">
                <button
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
                <label>Report date
                  <input type="date" max={today} value={selectedDay} onChange={(e) => {
                    if (e.target.validity.valid && e.target.value <= today) setReportDay(e.target.value);
                  }} />
                </label>
                {selectedDay !== today && <button type="button" onClick={() => setReportDay("")}>Today</button>}
                {selectedDay < today && (!s.reportHistorySince || selectedDay < s.reportHistorySince) &&
                  <p>Historical assignments and progress are based on surviving project records.</p>}
                <pre>{dailyLog}</pre>

              </>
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
