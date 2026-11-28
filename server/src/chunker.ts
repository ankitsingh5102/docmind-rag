/**
 * Split text into overlapping chunks on paragraph/sentence boundaries.
 * Keeps chunks near `maxChars` so each one fits comfortably in a prompt
 * while the overlap preserves context that spans a boundary.
 */
export function chunkText(text: string, maxChars = 800, overlap = 150): string[] {
  const clean = text.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean
    .split(/\n+/)
    .flatMap((para) => para.match(/[^.!?\n]+[.!?]*\s*/g) ?? [para])
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    // A single very long sentence gets hard-split.
    if (sentence.length > maxChars) {
      if (current) chunks.push(current.trim());
      for (let i = 0; i < sentence.length; i += maxChars - overlap) {
        chunks.push(sentence.slice(i, i + maxChars));
      }
      current = "";
      continue;
    }
    if ((current + "\n" + sentence).length > maxChars && current) {
      chunks.push(current.trim());
      const tail = current.slice(-overlap);
      current = tail.slice(tail.indexOf(" ") + 1) + "\n" + sentence;
    } else {
      current = current ? current + "\n" + sentence : sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}
