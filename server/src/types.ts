export interface Chunk {
  id: string;
  documentId: string;
  documentTitle: string;
  index: number;
  text: string;
}

export interface ScoredChunk extends Chunk {
  score: number;
}

export interface DocumentMeta {
  id: string;
  title: string;
  chunkCount: number;
  createdAt: string;
}

export interface Citation {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  snippet: string;
}

export interface Answer {
  answer: string;
  citations: Citation[];
  searches: string[];
  provider: string;
}
