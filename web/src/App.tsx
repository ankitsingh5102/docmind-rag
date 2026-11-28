import { useEffect, useState, type FormEvent } from "react";
import { api, type Answer, type DocumentMeta } from "./api";

/** Replace [chunk-id] markers with numbered references like [1]. */
function renderAnswer(a: Answer) {
  const order = a.citations.map((c) => c.chunkId);
  return a.answer.replace(/\[([0-9a-f-]{36}:\d+)\]/g, (_, id) => {
    const n = order.indexOf(id);
    return n >= 0 ? `[${n + 1}]` : "";
  });
}

export default function App() {
  const [docs, setDocs] = useState<DocumentMeta[]>([]);
  const [provider, setProvider] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [extraction, setExtraction] = useState<{ title: string; data: unknown } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = () => api.list().then(setDocs).catch((e) => setError(e.message));
  useEffect(() => {
    refresh();
    api.health().then((h) => setProvider(h.provider)).catch(() => setError("API not reachable — is the server running?"));
  }, []);

  async function run<T>(fn: () => Promise<T>) {
    setBusy(true);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onFiles(files: FileList | null) {
    if (!files) return;
    await run(async () => {
      for (const f of Array.from(files)) await api.upload(f.name, await f.text());
      await refresh();
    });
  }

  async function onAsk(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    const a = await run(() => api.ask(question));
    if (a) setAnswer(a);
  }

  return (
    <main>
      <header>
        <h1>DocMind</h1>
        <p>Upload documents, ask questions, get answers with citations.</p>
        {provider && <span className="badge">LLM: {provider}</span>}
      </header>

      {error && <div className="error">{error}</div>}

      <section className="card">
        <h2>Documents</h2>
        <label className="upload">
          <input type="file" accept=".txt,.md" multiple onChange={(e) => onFiles(e.target.files)} disabled={busy} />
          Upload .txt or .md files
        </label>
        {docs.length === 0 ? (
          <p className="muted">No documents yet. Try the files in /samples.</p>
        ) : (
          <ul className="docs">
            {docs.map((d) => (
              <li key={d.id}>
                <span>{d.title} <small className="muted">({d.chunkCount} {d.chunkCount === 1 ? "chunk" : "chunks"})</small></span>
                <span className="actions">
                  <button disabled={busy} onClick={async () => {
                    const data = await run(() => api.extract(d.id));
                    if (data) setExtraction({ title: d.title, data });
                  }}>Extract</button>
                  <button className="ghost" disabled={busy} onClick={() => run(async () => { await api.remove(d.id); await refresh(); })}>Delete</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Ask</h2>
        <form onSubmit={onAsk} className="ask">
          <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. How many days of annual leave do employees get?" />
          <button disabled={busy || docs.length === 0}>{busy ? "Thinking…" : "Ask"}</button>
        </form>
        {answer && (
          <div className="answer">
            <p>{renderAnswer(answer)}</p>
            {answer.citations.length > 0 && (
              <ol className="citations">
                {answer.citations.map((c) => (
                  <li key={c.chunkId}><strong>{c.documentTitle}</strong> — {c.snippet}</li>
                ))}
              </ol>
            )}
            {answer.searches.length > 0 && <p className="muted">Searches: {answer.searches.join(" · ")}</p>}
          </div>
        )}
      </section>

      {extraction && (
        <section className="card">
          <h2>Structured extraction — {extraction.title}</h2>
          <pre>{JSON.stringify(extraction.data, null, 2)}</pre>
        </section>
      )}
    </main>
  );
}
