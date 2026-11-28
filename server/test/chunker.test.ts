import { describe, expect, it } from "vitest";
import { chunkText } from "../src/chunker.js";

describe("chunkText", () => {
  it("returns a single chunk for short text", () => {
    expect(chunkText("Hello world.")).toEqual(["Hello world."]);
  });

  it("returns nothing for empty input", () => {
    expect(chunkText("   \n  ")).toEqual([]);
  });

  it("splits long text into chunks under the limit with overlap", () => {
    const text = Array.from({ length: 60 }, (_, i) => `Sentence number ${i} talks about topic ${i}.`).join(" ");
    const chunks = chunkText(text, 300, 60);
    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(360);
    // overlap: the start of chunk 2 appears at the end of chunk 1
    const firstWords = chunks[1].split(" ").slice(0, 3).join(" ");
    expect(chunks[0]).toContain(firstWords);
  });
});
