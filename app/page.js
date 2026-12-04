"use client";
import { useState, useEffect, useRef } from "react";
import {
  categories,
  sections,
  layouts,
  status,
  section,
  floor,
  report,
  day,
} from "../lib/site.mjs";
const tabs = ["Today", "Board", "Dispatch", "Report", "Supervisor"];
const names = {
  Today: "Today’s jobs",
  Board: "Project board",
  Dispatch: "Team dispatch",
  Report: "End-of-day report",
  Supervisor: "Supervisor",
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
      <small>
        {t.unit
          ? "F" +
            floor(t.unit) +
            " / SECTION " +
            section(t.unit) +
            " / UNIT " +
            t.unit
          : "SITE"}{" "}
        · {t.kind}
      </small>
      <h3>{t.title}</h3>
      <p>
        {t.location} {t.note}
      </p>
      <p>
        {status(t)} · {t.crew.join(", ") || "Open to claim"} · {t.when}
      </p>
      {t.block && (
        <p role="status">
          Blocked · {t.block.note} <FileLink name={t.block.photo} />
        </p>
      )}
      <FileLink name={t.photo} />
      <div className="steps">
        {t.steps.map((x, i) => (
          <button
            key={i}
            disabled={!mine || (!!t.block && !x.done)}
            aria-pressed={x.done}
            onClick={() =>
              act({ op: "step", id: t.id, index: i, done: !x.done })
            }
          >
            {x.done ? "☑" : "☐"} {x.label}
          </button>
        ))}
      </div>
      <button onClick={() => act({ op: mine ? "leave" : "join", id: t.id })}>
        {mine
          ? "Leave assignment"
          : t.crew.length
            ? "Join as helper"
            : "Claim job"}
      </button>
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
function AddWork({ act }) {
  const [kind, K] = useState("Punch"),
    [unit, U] = useState(""),
    [loc, L] = useState("");
  return (
    <details>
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
function Admin({ s, act, today }) {
  const d = s.drafts?.[0];
  return (
    <>
      <button onClick={() => act({ op: "lock" })}>Lock controls</button>
      <details>
        <summary>Project settings</summary>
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
        <summary>Add staff</summary>
        <Form button="Add person" submit={(v) => act({ op: "staff", ...v })}>
          <Field label="Staff name">
            <input required name="name" />
          </Field>
        </Form>
      </details>
      <details>
        <summary>Assign work</summary>
        <Form
          button="Save dispatch"
          submit={(v, f) =>
            act({
              op: "dispatch",
              id: v.id,
              when: v.when,
              crew: new FormData(f).getAll("crew"),
            })
          }
        >
          <Field label="Job">
            <select name="id">
              {s.tasks.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.unit} · {t.title} · {t.crew.join(", ") || "Unassigned"}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Work date">
            <input required type="date" name="when" defaultValue={today} />
          </Field>
          <fieldset>
            <legend>New crew</legend>
            {s.staff.map((n) => (
              <label key={n}>
                <input type="checkbox" name="crew" value={n} />
                {n}
              </label>
            ))}
          </fieldset>
        </Form>
      </details>
      <details>
        <summary>Section schedule</summary>
        <Form
          button="Save schedule"
          submit={(v) => act({ op: "schedule", ...v })}
        >
          <Field label="Floor">
            <input required name="floor" inputMode="numeric" />
          </Field>
          <Field label="Section">
            <Options name="section" items={Object.keys(sections)} />
          </Field>
          <Field label="Trade">
            <Options name="category" items={categories} />
          </Field>
          <Field label="Start">
            <input required type="date" name="start" />
          </Field>
          <Field label="Deadline">
            <input required type="date" name="end" />
          </Field>
        </Form>
      </details>
      <details>
        <summary>Plan review &amp; task generation</summary>
        <p>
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
          <p>{categories.join(" · ")}</p>
        </Form>
        {d && (
          <>
            <h3>Saved draft · {d.rows.length} jobs</h3>
            {d.rows.map((r, i) => (
              <p key={i}>
                {r.unit} · {r.title} · {r.steps.join(", ")}
              </p>
            ))}
            <button onClick={() => act({ op: "publish", draftId: d.id })}>
              Publish reviewed jobs
            </button>
          </>
        )}
      </details>
    </>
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
        <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => { close(); navigate(k); }}>{k}</button>
      )}<button onClick={async () => { close(); await logout(); }}>Logout</button></nav>
    </dialog>
  </header>;
}
export default function Page() {
  const [data, D] = useState(null),
    [actor, A] = useState(""),
    [tab, T] = useState("Today"),
    [person, P] = useState(""),
    [filter, F] = useState(""),
    [msg, M] = useState(""),
    [busy, B] = useState(false);
  const gen = useRef(0),
    pending = useRef(false);
  async function refresh() {
    const n = ++gen.current,
      r = await fetch("/api/site", { cache: "no-store" }),
      j = await r.json();
    if (!r.ok && !j.locked) throw Error("Board unavailable");
    if (n === gen.current) D(j);
  }
  useEffect(() => {
    A(localStorage.getItem("installer-name") || "");
    function poll() {
      refresh().catch(() =>
        M("Connection interrupted. Check again before editing."),
      );
    }
    poll();
    const i = setInterval(poll, 4000);
    return () => clearInterval(i);
  }, []);
  async function act(a) {
    if (pending.current) return false;
    pending.current = true;
    B(true);
    try {
      const r = await fetch("/api/site", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...a, actor, rev: data?.rev }),
        }),
        j = await r.json();
      await refresh();
      if (!r.ok) throw Error(j.error);
      M("Saved");
      return true;
    } catch (e) {
      M(e.message);
      return false;
    } finally {
      pending.current = false;
      B(false);
    }
  }
  const choose = (n) => {
    localStorage.setItem("installer-name", n);
    A(n);
    P("");
    T("Today");
    M("");
  };
  const s = data?.body,
    today = s && day(new Date(), s.tz),
    who = person || actor;
  const jobs = s?.tasks || [],
    daily = jobs.filter((t) => t.when === today),
    card = (t) => <Job key={t.id} t={t} actor={actor} act={act} />;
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
  const groups = [
    ...new Set(
      jobs
        .filter(match)
        .map((t) =>
          t.unit
            ? "Floor " + floor(t.unit) + " · Section " + section(t.unit)
            : "Site",
        ),
    ),
  ].sort();
  return (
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
      {!data ? (
        <h1>Loading field board…</h1>
      ) : data.locked ? (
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
          <h1>{names[tab]}</h1>
          <fieldset disabled={busy} className="content">
            {tab === "Today" && (
              <>
                <Field label="Whose list?">
                  <Options
                    items={s.staff}
                    value={who}
                    onChange={(e) => P(e.target.value)}
                  />
                </Field>
                <p>
                  {daily.filter((t) => t.crew.includes(who)).length} jobs for{" "}
                  {who}
                </p>
                {daily.filter((t) => t.crew.includes(who)).map(card)}
                <AddWork act={act} />
              </>
            )}
            {tab === "Board" && (
              <>
                <AddWork act={act} />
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
                {groups.map((g) => {
                  const rows = jobs.filter(
                    (t) =>
                      match(t) &&
                      (t.unit
                        ? "Floor " +
                          floor(t.unit) +
                          " · Section " +
                          section(t.unit)
                        : "Site") === g,
                  );
                  return (
                    <section key={g}>
                      <h2>{g}</h2>
                      {categories.map((c) => {
                        const steps = rows
                          .filter(
                            (t) => t.kind === "Install" && t.category === c,
                          )
                          .flatMap((t) => t.steps);
                        return steps.length ? (
                          <small key={c}>
                            {c} {steps.filter((x) => x.done).length}/
                            {steps.length}　
                          </small>
                        ) : null;
                      })}
                      {rows.map(card)}
                    </section>
                  );
                })}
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
                    {n !== "Unassigned" && (
                      <button
                        onClick={() => {
                          P(n);
                          T("Today");
                        }}
                      >
                        View {n}’s list
                      </button>
                    )}
                  </article>
                ))}
              </>
            )}
            {tab === "Report" && (
              <>
                <pre>{report(s, today)}</pre>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(report(s, today));
                      M("Report copied");
                    } catch {
                      M("Select the report text and copy it manually.");
                    }
                  }}
                >
                  Copy report
                </button>
                <details>
                  <summary>Activity log</summary>
                  {s.events
                    .slice(-100)
                    .reverse()
                    .map((e, i) => (
                      <p key={i}>
                        {e.at} · {e.actor} · {e.op} ·{" "}
                        {jobs.find((t) => t.id === e.id)?.title} {e.detail}
                      </p>
                    ))}
                </details>
              </>
            )}
            {tab === "Supervisor" &&
              (data.admin ? (
                <Admin s={s} act={act} today={today} />
              ) : (
                <Form
                  button="Unlock controls"
                  submit={(v) => act({ op: "unlock", ...v })}
                >
                  <Field label="Supervisor key">
                    <input type="password" name="key" required />
                  </Field>
                  {data.demo && <p>Local demo key: demo-supervisor</p>}
                </Form>
              ))}
          </fieldset>
        </>
      )}
    </main>
  );
}
