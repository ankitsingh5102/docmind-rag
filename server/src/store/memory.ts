import { cosine } from "../embeddings.js";
import type { Chunk, DocumentMeta, ScoredChunk } from "../types.js";
import type { VectorStore } from "./types.js";

/** In-process store: zero setup, used by default, in tests and in evals. */
export class MemoryStore implements VectorStore {
  private docs = new Map<string, DocumentMeta>();
  private rows: { chunk: Chunk; vector: number[] }[] = [];

  async init() {}

  async addDocument(meta: DocumentMeta, chunks: Chunk[], vectors: number[][]) {
    this.docs.set(meta.id, meta);
    chunks.forEach((chunk, i) => this.rows.push({ chunk, vector: vectors[i] }));
  }

  async listDocuments() {
    return [...this.docs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getChunks(documentId: string) {
    return this.rows.filter((r) => r.chunk.documentId === documentId).map((r) => r.chunk);
  }

  async deleteDocument(documentId: string) {
    const existed = this.docs.delete(documentId);
    this.rows = this.rows.filter((r) => r.chunk.documentId !== documentId);
    return existed;
  }

  async search(vector: number[], k: number): Promise<ScoredChunk[]> {
    return this.rows
      .map((r) => ({ ...r.chunk, score: cosine(vector, r.vector) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}
