import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import type { LlmProvider } from "./llm/types.js";
import type { DocumentService } from "./service.js";

const UploadBody = z.object({
  title: z.string().trim().min(1).max(200),
  text: z.string().min(1).max(2_000_000),
});
const AskBody = z.object({ question: z.string().trim().min(3).max(2000) });

export function createApp(docs: DocumentService, llm: LlmProvider) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "5mb" }));

  app.get("/api/health", (_req, res) => res.json({ ok: true, provider: llm.name }));

  app.get("/api/documents", async (_req, res) => res.json(await docs.list()));

  app.post("/api/documents", async (req, res) => {
    const { title, text } = UploadBody.parse(req.body);
    res.status(201).json(await docs.ingest(title, text));
  });

  app.delete("/api/documents/:id", async (req, res) => {
    const ok = await docs.remove(req.params.id);
    res.status(ok ? 204 : 404).end();
  });

  app.post("/api/ask", async (req, res) => {
    const { question } = AskBody.parse(req.body);
    res.json(await llm.answer(question, (q) => docs.search(q, 4)));
  });

  app.post("/api/documents/:id/extract", async (req, res) => {
    const chunks = await docs.chunks(req.params.id);
    if (chunks.length === 0) return res.status(404).json({ error: "Document not found" });
    const text = chunks.map((c) => c.text).join("\n\n");
    res.json(await llm.extract(chunks[0].documentTitle, text));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof z.ZodError) return res.status(400).json({ error: "Invalid request", details: err.issues });
    console.error(err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Internal error" });
  });

  return app;
}
