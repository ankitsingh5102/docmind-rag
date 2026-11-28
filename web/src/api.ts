export interface DocumentMeta { id: string; title: string; chunkCount: number; createdAt: string }
export interface Citation { chunkId: string; documentId: string; documentTitle: string; snippet: string }
export interface Answer { answer: string; citations: Citation[]; searches: string[]; provider: string }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...init });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  health: () => call<{ ok: boolean; provider: string }>("/api/health"),
  list: () => call<DocumentMeta[]>("/api/documents"),
  upload: (title: string, text: string) =>
    call<DocumentMeta>("/api/documents", { method: "POST", body: JSON.stringify({ title, text }) }),
  remove: (id: string) => call<void>(`/api/documents/${id}`, { method: "DELETE" }),
  ask: (question: string) => call<Answer>("/api/ask", { method: "POST", body: JSON.stringify({ question }) }),
  extract: (id: string) => call<Record<string, unknown>>(`/api/documents/${id}/extract`, { method: "POST" }),
};
