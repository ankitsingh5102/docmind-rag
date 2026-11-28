/**
 * Eval harness: ingests the sample docs, asks each golden question and reports
 *  - retrieval hit@4: was a chunk from the expected document retrieved?
 *  - answer accuracy:  does the answer contain the expected facts?
 *  - citation rate:    did the answer cite at least one source?
 * Runs with the configured provider (mock by default, so it's free and offline).
 * Usage: npm run eval            (exit code 1 if hit@4 < 0.8)
 */
import { readFileSync } from "node:fs";
import { loadConfig } from "../server/src/config.js";
import { HashingEmbedder } from "../server/src/embeddings.js";
import { createProvider } from "../server/src/llm/index.js";
import { DocumentService } from "../server/src/service.js";
import { MemoryStore } from "../server/src/store/memory.js";

interface Case { question: string; document: string; mustContain: string[] }

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const cases: Case[] = JSON.parse(read("./golden.json"));

const cfg = loadConfig();
const llm = createProvider(cfg);
const docs = new DocumentService(new MemoryStore(), new HashingEmbedder());
const titles = new Map<string, string>();
for (const file of new Set(cases.map((c) => c.document))) {
  titles.set(file, (await docs.ingest(file, read(`../samples/${file}`))).title);
}

let hits = 0, correct = 0, cited = 0;
for (const c of cases) {
  const retrieved = await docs.search(c.question, 4);
  const hit = retrieved.some((r) => r.documentTitle === titles.get(c.document));
  const ans = await llm.answer(c.question, (q) => docs.search(q, 4));
  const ok = c.mustContain.every((s) => ans.answer.toLowerCase().includes(s.toLowerCase()));
  hits += Number(hit); correct += Number(ok); cited += Number(ans.citations.length > 0);
  console.log(`${hit ? "✓" : "✗"} retrieval  ${ok ? "✓" : "✗"} answer  ${c.question}`);
}

const n = cases.length;
const pct = (x: number) => `${((x / n) * 100).toFixed(0)}%`;
console.log(`\nprovider=${llm.name}  cases=${n}`);
console.log(`retrieval hit@4: ${pct(hits)}   answer accuracy: ${pct(correct)}   citation rate: ${pct(cited)}`);
if (hits / n < 0.8) {
  console.error("Retrieval below 80% threshold");
  process.exit(1);
}
