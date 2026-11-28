import { z } from "zod";
import type { Answer, ScoredChunk } from "../types.js";

export type SearchFn = (query: string) => Promise<ScoredChunk[]>;

/** Structured fields pulled out of a document (validated with zod). */
export const ExtractionSchema = z.object({
  summary: z.string().describe("2-3 sentence summary of the document"),
  topics: z.array(z.string()).describe("Main topics, 3-6 short phrases"),
  entities: z
    .array(z.object({ name: z.string(), type: z.enum(["person", "organization", "product", "location", "other"]) }))
    .describe("Named entities mentioned in the document"),
  dates: z.array(z.object({ date: z.string(), context: z.string() })).describe("Dates or deadlines with what they refer to"),
  actionItems: z.array(z.string()).describe("Concrete tasks, requirements or next steps"),
});
export type Extraction = z.infer<typeof ExtractionSchema>;

export interface LlmProvider {
  readonly name: string;
  /** Answer a question; the provider decides what to search for via `search`. */
  answer(question: string, search: SearchFn): Promise<Answer>;
  /** Extract structured fields from a document's full text. */
  extract(title: string, text: string): Promise<Extraction>;
}
