# DocMind — RAG document assistant

Upload documents, ask questions in plain English, and get answers **grounded in your documents with citations**. Built with TypeScript, Node.js/Express, React, PostgreSQL + pgvector and the Anthropic API.

![CI](https://img.shields.io/badge/CI-GitHub_Actions-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue) ![License](https://img.shields.io/badge/license-MIT-green)

## Features

- **Agentic retrieval with tool calling**: The LLM gets a `search_documents` tool and decides what to search for. It can search several times with different wording before answering.
- **Cited answers**: every claim carries a `[chunk-id]` marker, and the UI turns these into numbered references with source snippets. Citations that don't match a retrieved chunk are dropped.
- **Structured extraction**: one click turns a document into validated JSON (summary, topics, entities, dates, action items) using LLM structured outputs and a **zod** schema.
- **Pluggable vector store**: an in-memory store with no setup, or **PostgreSQL + pgvector** (HNSW index, cosine distance) via Docker.
- **Eval harness**: a golden question set measures retrieval hit@4, answer accuracy and citation rate. It runs in CI and fails the build if retrieval drops below 80%.
- **Offline mock mode**: runs end to end with **no API key** (extractive answers plus heuristic extraction), so anyone can clone and try it.
- **Tested**: Vitest unit tests (chunking, embeddings, retrieval) and Supertest API tests. GitHub Actions runs typecheck, tests, eval and build on every push.

## Architecture

```
React (Vite)  ──►  Express API  ──►  DocumentService ──► Embedder (hashing, swappable)
   upload / ask        │                    │
   extract             │                    └──► VectorStore: Memory | Postgres + pgvector
                       └──► LlmProvider: Anthropic API (tool calling + structured outputs) | Mock
```

| Path | What it does |
|---|---|
| `server/src/chunker.ts` | Sentence-aware chunking with overlap |
| `server/src/embeddings.ts` | Deterministic local embeddings (hashing trick over unigrams and bigrams, L2-normalised) |
| `server/src/store/` | `VectorStore` interface, in-memory and pgvector implementations |
| `server/src/llm/anthropic.ts` | Tool-calling loop, citation handling, structured extraction via the Anthropic API |
| `server/src/llm/mock.ts` | Offline provider for demos, tests and evals |
| `server/src/app.ts` | REST API with zod request validation and central error handling |
| `evals/` | Golden set and eval runner |
| `web/` | React UI |

## Quick start

Requires Node.js 18+.

```bash
git clone <this repo> && cd docmind-rag
npm install
cp .env.example .env        # optional: works without changes in mock mode
npm run dev                 # API on :4000, UI on :5173
```

Open http://localhost:5173 and upload the files in `samples/`. Then ask questions like *"When will Billing API v1 be shut down?"*

### Use the Anthropic API

In `.env`:

```env
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=your-key-here
ANTHROPIC_MODEL=your-model-id
```

`.env` is git-ignored; never commit API keys.

### Use PostgreSQL + pgvector

```bash
docker compose up -d
# in .env
VECTOR_STORE=postgres
```

Tables and the HNSW index are created on startup.

## API

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/api/health` | | `{ ok, provider }` |
| GET | `/api/documents` | | document list |
| POST | `/api/documents` | `{ title, text }` | created document |
| DELETE | `/api/documents/:id` | | 204 / 404 |
| POST | `/api/ask` | `{ question }` | `{ answer, citations[], searches[], provider }` |
| POST | `/api/documents/:id/extract` | | structured JSON |

## Tests and evals

```bash
npm test          # unit + API tests
npm run eval      # golden-set eval (mock by default; set LLM_PROVIDER=anthropic to evaluate the live model)
npm run typecheck
```

Results on the 8 golden questions:

| Provider | Retrieval hit@4 | Answer accuracy | Citation rate |
|---|---|---|---|
| Mock (offline) | 100% | 100% | 100% |
| Anthropic API (live model) | 100% | 100% | 100% |

When the documents don't contain the answer, the model searches with reworded queries and then says so instead of guessing.

## Design notes

- **Why local embeddings?** They keep the project free to run and fully deterministic for tests. The `Embedder` interface is a single method, so you can plug in a hosted embedding model for production-quality semantic search.
- **Why let the model search?** A fixed top-k retrieval often misses when the question's wording differs from the document's. Giving the model a search tool lets it reformulate and search again, and the UI shows exactly which searches it ran.
- **Guarding citations**: answers are checked against the chunks that were actually retrieved, so the UI never shows a citation the model made up.

## Roadmap

- PDF and DOCX ingestion
- Streaming answers
- Hybrid search (BM25 plus vectors) and re-ranking
- Per-user document collections and auth

## License

MIT © Ankit Singh Solanki
