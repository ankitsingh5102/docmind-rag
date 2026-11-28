import type { Chunk, DocumentMeta, ScoredChunk } from "../types.js";

export interface VectorStore {
  init(): Promise<void>;
  addDocument(meta: DocumentMeta, chunks: Chunk[], vectors: number[][]): Promise<void>;
  listDocuments(): Promise<DocumentMeta[]>;
  getChunks(documentId: string): Promise<Chunk[]>;
  deleteDocument(documentId: string): Promise<boolean>;
  search(vector: number[], k: number): Promise<ScoredChunk[]>;
}
