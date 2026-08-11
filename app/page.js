"use client";

import { useEffect, useMemo, useState } from "react";

const STATUSES = [
  "Working",
  "Weekly Off",
  "Annual Leave",
  "Sick Leave",
  "Public Holiday",
];

const DOW = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

function tagClass(status) {
  if (status.includes("Weekly")) return "weekly";
  if (status.includes("Annual")) return "annual";
  if (status.includes("Sick")) return "sick";
  if (status.includes("Holiday")) return "holiday";
  return "";
}

function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

const emptyForm = { id: "", date: "", day: "", hours: "", details: "", status: "Working" };

export default function Home() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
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
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const stats = useMemo(() => {
    let hours = 0, worked = 0, leave = 0;
    for (const e of entries) {
      const h = parseFloat(e.hours);
      if (!isNaN(h)) { hours += h; worked += 1; }
      else if (e.status && e.status !== "Working") leave += 1;
    }
    return {
      hours,
      worked,
      leave,
      avg: worked ? (hours / worked).toFixed(1) : "0",
    };
  }, [entries]);

  function openAdd() {
    setForm(emptyForm);
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(e) {
    setForm({ ...e });
    setFormError("");
    setModalOpen(true);
  }

  function onDateChange(v) {
    const d = new Date(v + "T00:00:00");
    const day = isNaN(d) ? "" : DOW[d.getDay()];
    setForm((f) => ({ ...f, date: v, day }));
  }

  async function save() {
    setFormError("");
    if (!form.date) { setFormError("Pick a date."); return; }
    if (!passcode) { setFormError("Enter the passcode to save."); return; }
    setSaving(true);
    try {
      const method = editing ? "PUT" : "POST";
      const res = await fetch("/api/entries", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, passcode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed.");
      setModalOpen(false);
      await load();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(e) {
    if (!passcode) {
      const pc = window.prompt("Enter passcode to delete this entry:");
      if (!pc) return;
      setPasscode(pc);
      return doDelete(e, pc);
    }
    if (!window.confirm(`Delete the entry for ${e.date}?`)) return;
    return doDelete(e, passcode);
  }

  async function doDelete(e, pc) {
    try {
      const res = await fetch("/api/entries", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: e.id, passcode: pc }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed.");
      await load();
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="wrap">
      <header className="masthead">
        <div>
          <div className="eyebrow">Engineering Work-Log</div>
          <h1 className="title">Nihal</h1>
          <div className="subtitle">Daily timesheet · ZerveazyBiz (Flutter)</div>
        </div>
        <div className="meta">
          Project · <b>ZerveazyBiz</b><br />
          Contract start · <b>05 Feb 2026</b><br />
          Entries · <b>{entries.length}</b>
        </div>
      </header>

      <section className="summary">
        <div className="stat">
          <div className="k">Total hours</div>
          <div className="v accent">{stats.hours}</div>
        </div>
        <div className="stat">
          <div className="k">Days worked</div>
          <div className="v">{stats.worked}</div>
        </div>
        <div className="stat">
          <div className="k">Avg / day</div>
          <div className="v">{stats.avg}</div>
        </div>
        <div className="stat">
          <div className="k">Leave / off</div>
          <div className="v">{stats.leave}</div>
        </div>
      </section>

      <div className="toolbar">
        <span className="section-label">Daily entries</span>
        <button className="btn btn-primary" onClick={openAdd}>+ Add entry</button>
      </div>

      {loading && <div className="center-msg">Loading the log…</div>}

      {loadError && (
        <div className="center-msg">
          Couldn&apos;t load the log — {loadError}
          <br />
          <button className="btn btn-ghost" style={{ marginTop: 14 }} onClick={load}>
            Try again
          </button>
        </div>
      )}

      {!loading && !loadError && entries.length === 0 && (
        <div className="center-msg">
          No entries yet. Add your first day to start the log.
        </div>
      )}

      {!loading && !loadError && entries.length > 0 && (
        <div className="log">
          {entries.map((e) => {
            const h = parseFloat(e.hours);
            const isWork = !isNaN(h);
            const ot = isWork && h > 8;
            const barW = isWork ? Math.min(100, (h / 10) * 100) : 0;
            return (
              <div className={`row ${isWork ? "" : "leave"}`} key={e.id}>
                <div className="r-date">
                  {fmtDate(e.date)}
                  <span className="dow">{e.day}</span>
                </div>
                <div className={`r-hours ${ot ? "ot" : ""}`}>
                  {isWork ? (
                    <>{h}<span className="unit"> h</span></>
                  ) : (
                    <span className="unit">—</span>
                  )}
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

      <footer>
        <span>Data lives in Google Sheets.</span>
        <span>Viewing is public · editing needs the passcode.</span>
      </footer>

      {modalOpen && (
        <div className="scrim" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) setModalOpen(false); }}>
          <div className="modal">
            <h2>{editing ? "Edit entry" : "Add entry"}</h2>
            <p className="hint">
              {editing ? "Update this day's log." : "Log a day of work — or mark it as leave / off."}
            </p>

            {formError && <div className="err">{formError}</div>}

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
                <input
                  type="number" min="0" max="24" step="0.5"
                  value={form.hours}
                  disabled={form.status !== "Working"}
                  placeholder={form.status === "Working" ? "8" : "—"}
                  onChange={(e) => setForm((f) => ({ ...f, hours: e.target.value }))}
                />
              </div>
            </div>

            <div className="field">
              <label>Work details</label>
              <textarea
                value={form.details}
                disabled={form.status !== "Working"}
                placeholder={form.status === "Working" ? "What did you build today?" : "Not needed for leave days"}
                onChange={(e) => setForm((f) => ({ ...f, details: e.target.value }))}
              />
            </div>

            <div className="field">
              <label>Passcode</label>
              <input
                type="password"
                value={passcode}
                placeholder="Required to save"
                onChange={(e) => setPasscode(e.target.value)}
              />
            </div>

            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)} disabled={saving}>
                Cancel
              </button>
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
