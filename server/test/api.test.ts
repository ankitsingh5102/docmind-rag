import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { HashingEmbedder } from "../src/embeddings.js";
import { MockProvider } from "../src/llm/mock.js";
import { DocumentService } from "../src/service.js";
import { MemoryStore } from "../src/store/memory.js";

let app: ReturnType<typeof createApp>;
beforeEach(() => {
  app = createApp(new DocumentService(new MemoryStore(), new HashingEmbedder()), new MockProvider());
});

describe("API", () => {
  it("rejects invalid uploads with 400", async () => {
    const res = await request(app).post("/api/documents").send({ title: "" });
    expect(res.status).toBe(400);
  });

  it("uploads, lists, answers with citations and extracts", async () => {
    const up = await request(app)
      .post("/api/documents")
      .send({ title: "Policy", text: "Employees receive 24 days of paid annual leave. Requests must be submitted two weeks in advance." });
    expect(up.status).toBe(201);

    const list = await request(app).get("/api/documents");
    expect(list.body).toHaveLength(1);

    const ask = await request(app).post("/api/ask").send({ question: "How many days of annual leave do employees get?" });
    expect(ask.status).toBe(200);
    expect(ask.body.answer).toContain("24 days");
    expect(ask.body.citations[0].documentTitle).toBe("Policy");

    const ex = await request(app).post(`/api/documents/${up.body.id}/extract`);
    expect(ex.status).toBe(200);
    expect(ex.body).toHaveProperty("summary");
    expect(ex.body.actionItems.length).toBeGreaterThan(0);
  });

  it("returns 404 when extracting a missing document", async () => {
    const res = await request(app).post("/api/documents/nope/extract");
    expect(res.status).toBe(404);
  });
});
