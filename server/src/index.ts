import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { HashingEmbedder } from "./embeddings.js";
import { createProvider } from "./llm/index.js";
import { DocumentService } from "./service.js";
import { MemoryStore } from "./store/memory.js";
import { PostgresStore } from "./store/postgres.js";

const cfg = loadConfig();
const store = cfg.VECTOR_STORE === "postgres" ? new PostgresStore(cfg.DATABASE_URL) : new MemoryStore();
await store.init();

const app = createApp(new DocumentService(store, new HashingEmbedder()), createProvider(cfg));
app.listen(cfg.PORT, () => {
  console.log(`[docmind] API on http://localhost:${cfg.PORT} (llm=${cfg.LLM_PROVIDER}, store=${cfg.VECTOR_STORE})`);
});
