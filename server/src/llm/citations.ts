import type { Citation, ScoredChunk } from "../types.js";

export function toCitation(c: ScoredChunk): Citation {
  const text = c.text.replace(/^\s*#+\s*/gm, "").replace(/\s+/g, " ").trim();
  return {
    chunkId: c.id,
    documentId: c.documentId,
    documentTitle: c.documentTitle,
    snippet: text.length > 240 ? text.slice(0, 240) + "…" : text,
  };
}

/** Keep only chunks the model actually cited with [chunk-id] markers, in order. */
export function citedChunks(text: string, seen: Map<string, ScoredChunk>): ScoredChunk[] {
  const ids = [...text.matchAll(/\[([0-9a-f-]{36}:\d+)\]/g)].map((m) => m[1]);
  return [...new Set(ids)].map((id) => seen.get(id)).filter((c): c is ScoredChunk => Boolean(c));
}
