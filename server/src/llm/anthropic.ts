import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { Answer, ScoredChunk } from "../types.js";
import { citedChunks, toCitation } from "./citations.js";
import { ExtractionSchema, type Extraction, type LlmProvider, type SearchFn } from "./types.js";

const SYSTEM = `You answer questions using ONLY the user's uploaded documents.
Use the search_documents tool to find relevant passages; search more than once with different wording if the first results are weak.
Cite every claim with the chunk id in square brackets exactly as given, e.g. [3f2a...:4].
If the documents do not contain the answer, say so plainly instead of guessing.`;

const SEARCH_TOOL: Anthropic.Tool = {
  name: "search_documents",
  description: "Semantic search over the user's uploaded documents. Returns the most relevant chunks with their ids.",
  strict: true,
  input_schema: {
    type: "object",
    properties: { query: { type: "string", description: "What to search for" } },
    required: ["query"],
    additionalProperties: false,
  },
};

const MAX_TOOL_ROUNDS = 5;

/** Claude-backed provider: agentic retrieval via tool calling + structured outputs. */
export class AnthropicProvider implements LlmProvider {
  readonly name = "anthropic";
  private client = new Anthropic();

  constructor(private model: string) {}

  async answer(question: string, search: SearchFn): Promise<Answer> {
    const messages: Anthropic.MessageParam[] = [{ role: "user", content: question }];
    const seen = new Map<string, ScoredChunk>();
    const searches: string[] = [];

    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 16000,
        system: SYSTEM,
        tools: round < MAX_TOOL_ROUNDS ? [SEARCH_TOOL] : [],
        messages,
      });

      if (response.stop_reason === "refusal") {
        return { answer: "The model declined to answer this request.", citations: [], searches, provider: this.name };
      }

      const toolUses = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      if (response.stop_reason !== "tool_use" || toolUses.length === 0) {
        const text = response.content
          .filter((b): b is Anthropic.TextBlock => b.type === "text")
          .map((b) => b.text)
          .join("\n")
          .trim();
        const cited = citedChunks(text, seen);
        return { answer: text, citations: cited.map(toCitation), searches, provider: this.name };
      }

      messages.push({ role: "assistant", content: response.content });
      // Run all searches from this turn and return every result in ONE user message.
      const results: Anthropic.ToolResultBlockParam[] = await Promise.all(
        toolUses.map(async (tu) => {
          const query = String((tu.input as { query?: unknown }).query ?? "");
          searches.push(query);
          const hits = await search(query);
          hits.forEach((h) => seen.set(h.id, h));
          const content = hits.length
            ? hits.map((h) => `[${h.id}] (${h.documentTitle})\n${h.text}`).join("\n\n")
            : "No matching passages.";
          return { type: "tool_result" as const, tool_use_id: tu.id, content };
        }),
      );
      messages.push({ role: "user", content: results });
    }
    return { answer: "Stopped after too many search rounds.", citations: [], searches, provider: this.name };
  }

  async extract(title: string, text: string): Promise<Extraction> {
    const response = await this.client.messages.parse({
      model: this.model,
      max_tokens: 16000,
      messages: [
        {
          role: "user",
          content: `Extract structured information from this document.\n\n<document title="${title}">\n${text}\n</document>`,
        },
      ],
      output_config: { format: zodOutputFormat(ExtractionSchema) },
    });
    if (!response.parsed_output) throw new Error(`Extraction failed (stop_reason: ${response.stop_reason})`);
    return response.parsed_output;
  }
}
