/**
 * Local, dependency-free embeddings using the hashing trick over word unigrams
 * and bigrams, L2-normalised. Deterministic and offline, so tests, evals and the
 * mock mode need no API. The `Embedder` interface makes it easy to swap in a
 * hosted embedding model (e.g. Voyage AI) for production-quality retrieval.
 */
export const EMBEDDING_DIM = 512;

export interface Embedder {
  embed(text: string): number[];
}

const STOPWORDS = new Set(
  "a an and are as at be by for from has have in is it its of on or that the to was were will with this these those what which who how when where why do does did can i you we they".split(" "),
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((t) => !STOPWORDS.has(t));
}

function hash(s: string): number {
  // FNV-1a 32-bit
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export class HashingEmbedder implements Embedder {
  constructor(private dim = EMBEDDING_DIM) {}

  embed(text: string): number[] {
    const vec = new Array<number>(this.dim).fill(0);
    const tokens = tokenize(text);
    const features = [...tokens, ...tokens.slice(1).map((t, i) => `${tokens[i]}_${t}`)];
    for (const f of features) {
      const h = hash(f);
      vec[h % this.dim] += (h & 0x80000000) === 0 ? 1 : -1;
    }
    const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
    return vec.map((v) => v / norm);
  }
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot; // vectors are already unit length
}
