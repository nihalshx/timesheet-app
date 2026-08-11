"use client";

import { useEffect, useMemo, useState } from "react";

const STATUSES = ["Working", "Weekly Off", "Annual Leave", "Sick Leave", "Public Holiday"];
const DOW = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const NEW_PERSON = "__new__";

function tagClass(s) {
  if (s.includes("Weekly")) return "weekly";
  if (s.includes("Annual")) return "annual";
  if (s.includes("Sick")) return "sick";
  if (s.includes("Holiday")) return "holiday";
  return "";
}
function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}
function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}
function personStats(list) {
  let hours = 0, worked = 0, leave = 0, last = "";
  for (const e of list) {
    const h = parseFloat(e.hours);
    if (!isNaN(h)) { hours += h; worked += 1; }
    else if (e.status && e.status !== "Working") leave += 1;
    if (e.date > last) last = e.date;
  }
  return { hours, worked, leave, last, avg: worked ? (hours / worked).toFixed(1) : "0" };
}

const emptyForm = { id: "", employee: "", date: "", day: "", hours: "", details: "", status: "Working" };

export default function Home() {
  const [entries, setEntries] = useState([]);
  const [team, setTeam] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState(null); // employee name or null = roster

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [newName, setNewName] = useState("");
  const [passcode, setPasscode] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const editing = Boolean(form.id);

  async function load() {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/entries", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load entries.");
      setEntries(data.entries || []);
      setTeam(data.team || []);
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  // Roster = every employee from the Team tab + everyone who appears in entries.
  const roster = useMemo(() => {
    const map = new Map();
    for (const m of team) {
      if (m.name) map.set(m.name, { name: m.name, project: m.project, role: m.role, start: m.start, list: [] });
    }
    for (const e of entries) {
      if (!e.employee) continue;
      if (!map.has(e.employee)) map.set(e.employee, { name: e.employee, project: "", role: "", start: "", list: [] });
      map.get(e.employee).list.push(e);
    }
    return [...map.values()]
      .map((p) => ({ ...p, stats: personStats(p.list) }))
      .sort((a, b) => b.stats.hours - a.stats.hours);
  }, [entries, team]);

  const teamTotals = useMemo(() => {
    let hours = 0, worked = 0;
    for (const e of entries) {
      const h = parseFloat(e.hours);
      if (!isNaN(h)) { hours += h; worked += 1; }
    }
    return { hours, worked, people: roster.length };
  }, [entries, roster]);

  const names = useMemo(() => roster.map((p) => p.name), [roster]);
  const current = useMemo(() => roster.find((p) => p.name === selected) || null, [roster, selected]);

  function openAdd() {
    setForm({ ...emptyForm, employee: selected || (names[0] || "") });
    setNewName("");
    setFormError("");
    setModalOpen(true);
  }
  function openEdit(e) {
    setForm({ ...e });
    setNewName("");
    setFormError("");
    setModalOpen(true);
  }
  function onDateChange(v) {
    const d = new Date(v + "T00:00:00");
    setForm((f) => ({ ...f, date: v, day: isNaN(d) ? "" : DOW[d.getDay()] }));
  }

  async function save() {
    setFormError("");
    const employee = form.employee === NEW_PERSON ? newName.trim() : form.employee;
    if (!employee) { setFormError("Choose or name an employee."); return; }
    if (!form.date) { setFormError("Pick a date."); return; }
    if (!passcode) { setFormError("Enter the passcode to save."); return; }
    setSaving(true);
    try {
      const method = editing ? "PUT" : "POST";
      const res = await fetch("/api/entries", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, employee, passcode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed.");
      setModalOpen(false);
      if (!selected) setSelected(employee);
      await load();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(e) {
    let pc = passcode;
    if (!pc) { pc = window.prompt("Enter passcode to delete this entry:"); if (!pc) return; setPasscode(pc); }
    else if (!window.confirm(`Delete the entry for ${e.date}?`)) return;
    try {
      const res = await fetch("/api/entries", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: e.id, passcode: pc }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed.");
      await load();
    } catch (err) { alert(err.message); }
  }

  return (
    <div className="wrap">
      <header className="masthead">
        <div>
          <div className="eyebrow">{selected ? "Engineering Work-Log" : "Team Timesheet"}</div>
          <h1 className="title">{selected || "The Team"}</h1>
          <div className="subtitle">
            {selected
              ? `${current?.role || "Daily timesheet"} · ${current?.project || "ZerveazyBiz"}`
              : "Daily work-logs across the team · ZerveazyBiz"}
          </div>
        </div>
        <div className="meta">
          {selected ? (
            <>Contract start · <b>{current?.start || "—"}</b><br />
            Entries · <b>{current?.list.length || 0}</b></>
          ) : (
            <>People · <b>{teamTotals.people}</b><br />
            Team hours · <b>{teamTotals.hours}</b></>
          )}
        </div>
      </header>

      {selected && (
        <button className="back" onClick={() => setSelected(null)}>← All people</button>
      )}

      {loading && <div className="center-msg">Loading the team…</div>}

      {loadError && (
        <div className="center-msg">
          Couldn&apos;t load — {loadError}
          <br />
          <button className="btn btn-ghost" style={{ marginTop: 14 }} onClick={load}>Try again</button>
        </div>
      )}

      {/* ───────── ROSTER VIEW ───────── */}
      {!loading && !loadError && !selected && (
        <>
          <div className="toolbar">
            <span className="section-label">Team members</span>
            <button className="btn btn-primary" onClick={openAdd}>+ Add entry</button>
          </div>

          {roster.length === 0 ? (
            <div className="center-msg">No people yet. Add an entry to add your first team member.</div>
          ) : (
            <div className="roster">
              {roster.map((p) => (
                <button className="card" key={p.name} onClick={() => setSelected(p.name)}>
                  <div className="card-top">
                    <div className="avatar">{initials(p.name)}</div>
                    <div className="card-id">
                      <div className="card-name">{p.name}</div>
                      <div className="card-role">{p.role || p.project || "ZerveazyBiz"}</div>
                    </div>
                  </div>
                  <div className="card-stats">
                    <div><span className="cs-v accent">{p.stats.hours}</span><span className="cs-k">hours</span></div>
                    <div><span className="cs-v">{p.stats.worked}</span><span className="cs-k">days</span></div>
                    <div><span className="cs-v">{p.stats.leave}</span><span className="cs-k">leave</span></div>
                  </div>
                  <div className="card-foot">
                    {p.stats.last ? `Last logged ${fmtDate(p.stats.last)}` : "No entries yet"}
                    <span className="chev">→</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* ───────── PERSON VIEW ───────── */}
      {!loading && !loadError && selected && current && (
        <>
          <section className="summary">
            <div className="stat"><div className="k">Total hours</div><div className="v accent">{current.stats.hours}</div></div>
            <div className="stat"><div className="k">Days worked</div><div className="v">{current.stats.worked}</div></div>
            <div className="stat"><div className="k">Avg / day</div><div className="v">{current.stats.avg}</div></div>
            <div className="stat"><div className="k">Leave / off</div><div className="v">{current.stats.leave}</div></div>
          </section>

          <div className="toolbar">
            <span className="section-label">Daily entries</span>
            <button className="btn btn-primary" onClick={openAdd}>+ Add entry</button>
          </div>

          {current.list.length === 0 ? (
            <div className="center-msg">No entries yet for {selected}.</div>
          ) : (
            <div className="log">
              {current.list.map((e) => {
                const h = parseFloat(e.hours);
                const isWork = !isNaN(h);
                const ot = isWork && h > 8;
                const barW = isWork ? Math.min(100, (h / 10) * 100) : 0;
                return (
                  <div className={`row ${isWork ? "" : "leave"}`} key={e.id}>
                    <div className="r-date">{fmtDate(e.date)}<span className="dow">{e.day}</span></div>
                    <div className={`r-hours ${ot ? "ot" : ""}`}>
                      {isWork ? <>{h}<span className="unit"> h</span></> : <span className="unit">—</span>}
                    </div>
                    <div className="r-body">
                      {isWork ? (
                        <>
                          <div className="r-details">{e.details || <span className="r-empty">No details</span>}</div>
                          <div className={`bar ${ot ? "ot" : ""}`} style={{ width: `${barW}%` }} />
                        </>
                      ) : (
                        <span className={`tag ${tagClass(e.status)}`}>{e.status}</span>
                      )}
                    </div>
                    <div className="r-actions">
                      <button className="icon-btn" onClick={() => openEdit(e)}>Edit</button>
                      <button className="icon-btn del" onClick={() => remove(e)}>Del</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <footer>
        <span>Data lives in Google Sheets.</span>
        <span>Viewing is public · editing needs the passcode.</span>
      </footer>

      {modalOpen && (
        <div className="scrim" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) setModalOpen(false); }}>
          <div className="modal">
            <h2>{editing ? "Edit entry" : "Add entry"}</h2>
            <p className="hint">{editing ? "Update this day's log." : "Log a day for a team member — or mark leave / off."}</p>

            {formError && <div className="err">{formError}</div>}

            <div className="field">
              <label>Employee</label>
              <select value={form.employee} onChange={(e) => setForm((f) => ({ ...f, employee: e.target.value }))}>
                {names.length === 0 && <option value="">— none yet —</option>}
                {names.map((n) => <option key={n} value={n}>{n}</option>)}
                <option value={NEW_PERSON}>+ New person…</option>
              </select>
            </div>
            {form.employee === NEW_PERSON && (
              <div className="field">
                <label>New person&apos;s name</label>
                <input value={newName} placeholder="e.g. Aisha" onChange={(e) => setNewName(e.target.value)} />
              </div>
            )}

            <div className="grid-2">
              <div className="field">
                <label>Date</label>
                <input type="date" value={form.date} onChange={(e) => onDateChange(e.target.value)} />
              </div>
              <div className="field">
                <label>Day</label>
                <input value={form.day} readOnly placeholder="auto" />
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Status</label>
                <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Hours</label>
                <input type="number" min="0" max="24" step="0.5" value={form.hours}
                  disabled={form.status !== "Working"}
                  placeholder={form.status === "Working" ? "8" : "—"}
                  onChange={(e) => setForm((f) => ({ ...f, hours: e.target.value }))} />
              </div>
            </div>

            <div className="field">
              <label>Work details</label>
              <textarea value={form.details} disabled={form.status !== "Working"}
                placeholder={form.status === "Working" ? "What did they build today?" : "Not needed for leave days"}
                onChange={(e) => setForm((f) => ({ ...f, details: e.target.value }))} />
            </div>

            <div className="field">
              <label>Passcode</label>
              <input type="password" value={passcode} placeholder="Required to save"
                onChange={(e) => setPasscode(e.target.value)} />
            </div>

            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)} disabled={saving}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Add entry"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
