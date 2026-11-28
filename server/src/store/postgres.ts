import pg from "pg";
import { EMBEDDING_DIM } from "../embeddings.js";
import type { Chunk, DocumentMeta, ScoredChunk } from "../types.js";
import type { VectorStore } from "./types.js";

/** PostgreSQL + pgvector store with an HNSW index for cosine similarity. */
export class PostgresStore implements VectorStore {
  private pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new pg.Pool({ connectionString });
  }

  async init() {
    await this.pool.query(`
      CREATE EXTENSION IF NOT EXISTS vector;
      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        chunk_count INT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS chunks (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        idx INT NOT NULL,
        text TEXT NOT NULL,
        embedding vector(${EMBEDDING_DIM}) NOT NULL
      );
      CREATE INDEX IF NOT EXISTS chunks_embedding_idx ON chunks USING hnsw (embedding vector_cosine_ops);
    `);
  }

  async addDocument(meta: DocumentMeta, chunks: Chunk[], vectors: number[][]) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "INSERT INTO documents (id, title, chunk_count, created_at) VALUES ($1, $2, $3, $4)",
        [meta.id, meta.title, meta.chunkCount, meta.createdAt],
      );
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        await client.query(
          "INSERT INTO chunks (id, document_id, idx, text, embedding) VALUES ($1, $2, $3, $4, $5)",
          [c.id, c.documentId, c.index, c.text, `[${vectors[i].join(",")}]`],
        );
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async listDocuments(): Promise<DocumentMeta[]> {
    const { rows } = await this.pool.query(
      "SELECT id, title, chunk_count, created_at FROM documents ORDER BY created_at DESC",
    );
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      chunkCount: r.chunk_count,
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }

  async getChunks(documentId: string): Promise<Chunk[]> {
    const { rows } = await this.pool.query(
      `SELECT c.id, c.document_id, d.title, c.idx, c.text FROM chunks c
       JOIN documents d ON d.id = c.document_id WHERE c.document_id = $1 ORDER BY c.idx`,
      [documentId],
    );
    return rows.map((r) => ({ id: r.id, documentId: r.document_id, documentTitle: r.title, index: r.idx, text: r.text }));
  }

  async deleteDocument(documentId: string) {
    const res = await this.pool.query("DELETE FROM documents WHERE id = $1", [documentId]);
    return (res.rowCount ?? 0) > 0;
  }

  async search(vector: number[], k: number): Promise<ScoredChunk[]> {
    const { rows } = await this.pool.query(
      `SELECT c.id, c.document_id, d.title, c.idx, c.text, 1 - (c.embedding <=> $1) AS score
       FROM chunks c JOIN documents d ON d.id = c.document_id
       ORDER BY c.embedding <=> $1 LIMIT $2`,
      [`[${vector.join(",")}]`, k],
    );
    return rows.map((r) => ({
      id: r.id, documentId: r.document_id, documentTitle: r.title, index: r.idx, text: r.text, score: Number(r.score),
    }));
  }
}
