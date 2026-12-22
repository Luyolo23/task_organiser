import { useEffect, useState } from "react";

type Task = { id: number; title: string; owner: string; due: string | null; priority: string;
  quote: string; verified: boolean; done: boolean; summary: string };

const today = new Date().toLocaleDateString("en-CA");

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch("/api" + path, { method,
    headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) throw new Error("That didn't work. Check the backend terminal for the reason.");
  return res.json();
}

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [text, setText] = useState("");
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState("Home");

  const load = () => api<Task[]>("/tasks").then(setTasks).catch(e => setStatus(e.message));
  useEffect(() => { load(); }, []);

  async function organise() {
    setBusy(true); setStatus("Reading your notes…");
    try {
      const added = await api<Task[]>("/notes", "POST", { text, date });
      setStatus(added.length ? `${added[0].summary} (${added.length} added)` : "No action items found.");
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
        <label><input type="checkbox" checked={t.done} onChange={() => save(t, { done: !t.done })} />
          <span className={t.done ? "done" : ""}>{t.title}</span></label>
        <div className="meta">
          <input aria-label="Owner" placeholder="Who owns this?" defaultValue={t.owner}
                 onBlur={e => e.target.value !== t.owner && save(t, { owner: e.target.value })} />
          <input aria-label="Due date" type="date" value={t.due ?? ""}
                 onChange={e => save(t, { due: e.target.value || null })} />
          <span>{reason(t)}</span>
        </div>
        <q>{t.quote}</q>
        {!t.verified && <small>Quote not found word for word. Check this one.</small>}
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

  return (
      <div className="app">
        <nav>
          <strong>Never Guess</strong>
          {Object.entries(views).map(([name, list]) => (
              <button key={name} aria-pressed={view === name} onClick={() => setView(name)}>
                {name} <span>{list.length}</span></button>
          ))}
        </nav>
        <main>
          {view === "Home" && <div className="grid">
            <section className="card">
              <h2>Progress</h2>
              <b className="big">{percent}%</b>
              <div className="bar"><i style={{ width: `${percent}%` }} /></div>
              <p>{done} of {tasks.length} done</p>
            </section>
            <section className="card hot">
              <h2>Do this next</h2>
              <p className="next">{open[0]?.title ?? "Nothing waiting"}</p>
              {open[0] && <p>{reason(open[0])}</p>}
            </section>
            <section className="card">
              <h2>Due in the next 7 days</h2>
              <div className="week">{week.map(d => (
                  <div key={d.key}><b>{d.count}</b><i style={{ height: `${8 + (d.count / most) * 72}px` }} />{d.day}</div>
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
          <h1>{view === "Home" ? "Open tasks" : view}</h1>
          {views[view].length ? <ul>{views[view].map(card)}</ul> : <p>Nothing here yet.</p>}
        </main>
      </div>
  );
}