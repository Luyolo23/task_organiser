import { useEffect, useState } from "react";

type Task = { id: number; title: string; owner: string; due: string | null; priority: string;
  quote: string; verified: boolean; done: boolean; summary: string };
type Note = { id: number; date: string; summary: string; text: string };
type Added = { note: Note; tasks: Task[] };

const icons: Record<string, string> = {
  Home: "M3 11l9-8 9 8v10h-6v-6H9v6H3z",
  "Needs details": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v6M12 17v.01",
  Done: "M4 12l5 5L20 6",
  Notes: "M4 5h16M4 12h16M4 19h10",
};

const today = new Date().toLocaleDateString("en-CA");
const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(API_BASE + "/api" + path, { method,
    headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || `Request failed (${res.status}). Please try again.`);
  }
  return res.json();
}

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [text, setText] = useState("");
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState("Home");
  const [range, setRange] = useState("All");
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("theme") ?? "dark"; } catch { return "dark"; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("theme", theme); } catch { /* storage blocked */ }
  }, [theme]);

  const load = () => Promise.all([api<Task[]>("/tasks"), api<Note[]>("/notes")])
      .then(([t, n]) => { setTasks(t); setNotes(n); }).catch(e => setStatus(e.message));
  useEffect(() => { load(); }, []);

  async function organise() {
    setBusy(true); setStatus("Reading your notes…");
    try {
      const added = await api<Added>("/notes", "POST", { text, date });
      setStatus(added.tasks.length
          ? `${added.note.summary} (${added.tasks.length} action item${added.tasks.length === 1 ? "" : "s"} added)`
          : `${added.note.summary} (no action items found)`);
      setText(""); await load();
    } catch (e) { setStatus((e as Error).message); }
    setBusy(false);
  }

  const save = (t: Task, change: Partial<Task>) =>
      api(`/tasks/${t.id}`, "PUT", { ...t, ...change }).then(load).catch(e => setStatus(e.message));

  const open = tasks.filter(t => !t.done);
  const reason = (t: Task) => !t.due ? `${t.priority} priority` :
      t.due < today ? "overdue" : t.due === today ? "due today" : `due ${t.due}`;

  const card = (t: Task) => (
      <li key={t.id}>
        <div className="task-top">
          <label><input type="checkbox" checked={t.done} onChange={() => save(t, { done: !t.done })} />
            <span className={t.done ? "done" : ""}>{t.title}</span></label>
          <div className="pills">
            <span className={t.done ? "green" : t.due && t.due < today ? "red" : "amber"}>
              {t.done ? "Done" : t.due && t.due < today ? "Overdue" : unclear(t) ? "Needs details" : "Open"}</span>
            <span>{t.priority} priority</span>
          </div>
        </div>
        <div className="meta">
          <input aria-label="Owner" placeholder="Who owns this?" defaultValue={t.owner}
                 onBlur={e => e.target.value !== t.owner && save(t, { owner: e.target.value })} />
          <input aria-label="Due date" type="date" value={t.due ?? ""}
                 onChange={e => save(t, { due: e.target.value || null })} />
        </div>
        <q>{t.quote}</q>
        {!t.verified && <small>{t.quote ? "Quote not found word for word. Check this one." : "No source quote. Check this one."}</small>}
      </li>
  );

  const unclear = (t: Task) => !t.done && (!t.owner || !t.due);

  const done = tasks.length - open.length;
  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() + i);
    const key = d.toLocaleDateString("en-CA");
    return { key, day: d.toLocaleDateString("en", { weekday: "short" }), count: open.filter(t => t.due === key).length };
  });
  const most = Math.max(1, ...week.map(d => d.count));
  const views: Record<string, Task[]> = {
    Home: open, "Needs details": tasks.filter(unclear), Done: tasks.filter(t => t.done),
  };

  const weekEnd = week[6].key;
  const inRange = (t: Task) => range === "All" ? true :
      range === "Today" ? !!t.due && t.due <= today :
          range === "This week" ? !!t.due && t.due <= weekEnd : !t.due || t.due > weekEnd;
  const shown = (views[view] ?? []).filter(t => inRange(t) &&
      `${t.title} ${t.owner}`.toLowerCase().includes(query.toLowerCase()));
  const dueToday = open.filter(t => t.due === today);

  return (
      <div className="app">
        <nav>
          <strong><i />NextStep</strong>
          {Object.entries(views).map(([name, list]) => (
              <button key={name} aria-pressed={view === name} onClick={() => setView(name)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[name]} /></svg>
                {name} <span>{list.length}</span></button>
          ))}
          <button aria-pressed={view === "Notes"} onClick={() => setView("Notes")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons.Notes} /></svg>
            Notes <span>{notes.length}</span></button>
          <div className="next">
            <small>Do this next</small>
            <p>{open[0]?.title ?? "Nothing waiting"}</p>
            {open[0] && <><small>{reason(open[0])}</small>
              <button onClick={() => save(open[0], { done: true })}>Mark done</button></>}
          </div>
        </nav>
        <main>
          <header>
            <input type="search" aria-label="Search tasks" placeholder="Search tasks or owners"
                   value={query} onChange={e => setQuery(e.target.value)} />
            <button role="switch" aria-checked={theme === "light"}
                    onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
              {theme === "dark" ? "☀ Light mode" : "☾ Dark mode"}</button>
          </header>
          {view === "Home" && <div className="grid">
            <section className="card">
              <h2>Progress</h2>
              <b className="big">{percent}%</b>
              <div className="bar"><i style={{ width: `${percent}%` }} /></div>
              <p>{done} of {tasks.length} done</p>
            </section>
            <section className="card">
              <h2>Due today</h2>
              <b className="big">{dueToday.length}</b>
              <p>{dueToday.filter(t => t.priority === "high").length} high priority</p>
            </section>
            <section className="card">
              <h2>Next 7 days</h2>
              <div className="week">{week.map(d => (
                  <div key={d.key}><b>{d.count}</b><i style={{ height: `${8 + (d.count / most) * 48}px` }} />{d.day}</div>
              ))}</div>
            </section>
            <section className="card wide">
              <h2>Add notes</h2>
              <textarea aria-label="Notes" rows={5} value={text} onChange={e => setText(e.target.value)}
                        placeholder="Paste meeting notes or a voice-note transcript" />
              <div className="meta">
                <label>Written on <input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
                <button className="primary" disabled={busy || !text.trim()} onClick={organise}>Organise notes</button>
              </div>
            </section>
          </div>}
          <p role="status">{status}</p>
          {view === "Notes" ? <>
            <div className="heading"><h1>Saved notes</h1></div>
            {notes.length ? <ul>{notes.map(n => (
                <li key={n.id}>
                  <div className="pills"><span>{n.date}</span></div>
                  <strong>{n.summary}</strong>
                  <details><summary>Original notes</summary><pre>{n.text}</pre></details>
                </li>
            ))}</ul> : <p>No notes saved yet. Add some on the Home page.</p>}
          </> : <>
            <div className="heading">
              <h1>{view === "Home" ? "My tasks" : view}</h1>
              <div>{["All", "Today", "This week", "Backlog"].map(r =>
                  <button key={r} aria-pressed={range === r} onClick={() => setRange(r)}>{r}</button>)}</div>
            </div>
            {shown.length ? <ul>{shown.map(card)}</ul> : <p>No tasks match this view.</p>}
          </>}
        </main>
      </div>
  );
}