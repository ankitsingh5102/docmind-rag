import { tokenize } from "../embeddings.js";
import type { Answer } from "../types.js";
import { toCitation } from "./citations.js";
import type { Extraction, LlmProvider, SearchFn } from "./types.js";

/**
 * Offline provider: extractive answers from the best-matching chunks and
 * heuristic extraction. Lets anyone run the app, tests and evals with no API key.
 */
/** Sentences without markdown headings or list markers. */
function splitSentences(text: string): string[] {
  return text
    .split("\n")
    .filter((line) => !/^\s*#/.test(line))
    .join(" ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/^[-*]\s+/, "").trim())
    .filter((s) => s.length > 3);
}

export class MockProvider implements LlmProvider {
  readonly name = "mock";

  async answer(question: string, search: SearchFn): Promise<Answer> {
    const hits = (await search(question)).filter((h) => h.score > 0.05);
    if (hits.length === 0) {
      return { answer: "I couldn't find anything relevant in the uploaded documents.", citations: [], searches: [question], provider: this.name };
    }
    const qTokens = new Set(tokenize(question));
    const sentences = hits.slice(0, 2).flatMap((h) =>
      splitSentences(h.text).map((s) => ({
        s,
        overlap: tokenize(s).filter((t) => qTokens.has(t)).length,
        id: h.id,
      })),
    );
    const best = sentences.sort((a, b) => b.overlap - a.overlap).slice(0, 2);
    const answer = best.map((b) => `${b.s} [${b.id}]`).join(" ");
    return { answer, citations: hits.slice(0, 2).map(toCitation), searches: [question], provider: this.name };
  }

  async extract(_title: string, text: string): Promise<Extraction> {
    const sentences = splitSentences(text);
    const freq = new Map<string, number>();
    for (const t of tokenize(text)) if (t.length > 3 && !/^\d+$/.test(t)) freq.set(t, (freq.get(t) ?? 0) + 1);
    const topics = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t);
    const prose = sentences.join(" ");
    const names = [...new Set(prose.match(/\b[A-Z][a-z]+(?: [A-Z][a-z]+)+\b/g) ?? [])].slice(0, 8);
    const dates = [...text.matchAll(/\b(\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2},? \d{4})\b/g)]
      .slice(0, 6)
      .map((m) => ({ date: m[1], context: sentences.find((s) => s.includes(m[1])) ?? "" }));
    const actionItems = sentences.filter((s) => /\b(must|should|need to|required|deadline|action)\b/i.test(s)).slice(0, 5);
    return {
      summary: sentences.slice(0, 2).join(" "),
      topics,
      entities: names.map((name) => ({ name, type: "other" as const })),
      dates,
      actionItems,
    };
  }
}
