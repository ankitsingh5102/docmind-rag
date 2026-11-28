import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HashingEmbedder, cosine } from "../src/embeddings.js";
import { DocumentService } from "../src/service.js";
import { MemoryStore } from "../src/store/memory.js";

const sample = (name: string) => readFileSync(new URL(`../../samples/${name}`, import.meta.url), "utf8");

describe("HashingEmbedder", () => {
  const e = new HashingEmbedder();
  it("produces unit vectors", () => {
    const v = e.embed("annual leave policy");
    expect(Math.sqrt(v.reduce((s, x) => s + x * x, 0))).toBeCloseTo(1, 5);
  });
  it("scores related text higher than unrelated text", () => {
    const q = e.embed("how many days of annual leave");
    expect(cosine(q, e.embed("employees receive 24 days of paid annual leave"))).toBeGreaterThan(
      cosine(q, e.embed("webhook signatures use a shared secret")),
    );
  });
});

describe("DocumentService", () => {
  it("retrieves the right document for a question", async () => {
    const svc = new DocumentService(new MemoryStore(), new HashingEmbedder());
    await svc.ingest("Handbook", sample("employee-handbook.md"));
    await svc.ingest("Migration", sample("api-migration-plan.md"));
    const [top] = await svc.search("When is the v1 billing API shut down?", 1);
    expect(top.documentTitle).toBe("Migration");
  });

  it("deletes documents and their chunks", async () => {
    const svc = new DocumentService(new MemoryStore(), new HashingEmbedder());
    const doc = await svc.ingest("Handbook", sample("employee-handbook.md"));
    expect(await svc.remove(doc.id)).toBe(true);
    expect(await svc.list()).toHaveLength(0);
    expect(await svc.search("leave", 3)).toHaveLength(0);
  });
});
