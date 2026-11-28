import { randomUUID } from "node:crypto";
import { chunkText } from "./chunker.js";
import type { Embedder } from "./embeddings.js";
import type { VectorStore } from "./store/types.js";
import type { Chunk, DocumentMeta, ScoredChunk } from "./types.js";

/** Ingestion and retrieval, independent of HTTP and of the LLM provider. */
export class DocumentService {
  constructor(private store: VectorStore, private embedder: Embedder) {}

  async ingest(title: string, text: string): Promise<DocumentMeta> {
    const pieces = chunkText(text);
    if (pieces.length === 0) throw new Error("Document is empty");
    const id = randomUUID();
    const chunks: Chunk[] = pieces.map((t, index) => ({
      id: `${id}:${index}`, documentId: id, documentTitle: title, index, text: t,
    }));
    const meta: DocumentMeta = { id, title, chunkCount: chunks.length, createdAt: new Date().toISOString() };
    await this.store.addDocument(meta, chunks, chunks.map((c) => this.embedder.embed(c.text)));
    return meta;
  }

  search(query: string, k = 4): Promise<ScoredChunk[]> {
    return this.store.search(this.embedder.embed(query), k);
  }

  list() { return this.store.listDocuments(); }
  chunks(documentId: string) { return this.store.getChunks(documentId); }
  remove(documentId: string) { return this.store.deleteDocument(documentId); }
}
