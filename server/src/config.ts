import { existsSync } from "node:fs";
import { resolve } from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

// Load .env from the repo root (one level above /server) or the current dir.
for (const p of [resolve(process.cwd(), "../.env"), resolve(process.cwd(), ".env")]) {
  if (existsSync(p)) dotenv.config({ path: p });
}

const ConfigSchema = z.object({
  LLM_PROVIDER: z.enum(["anthropic", "mock"]).default("mock"),
  ANTHROPIC_MODEL: z.string().default(""),
  VECTOR_STORE: z.enum(["memory", "postgres"]).default("memory"),
  DATABASE_URL: z.string().default("postgres://docmind:docmind@localhost:5432/docmind"),
  PORT: z.coerce.number().default(4000),
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const cfg = ConfigSchema.parse(env);
  if (cfg.LLM_PROVIDER === "anthropic" && (!env.ANTHROPIC_API_KEY || !cfg.ANTHROPIC_MODEL)) {
    console.warn("[docmind] LLM_PROVIDER=anthropic needs ANTHROPIC_API_KEY and ANTHROPIC_MODEL — falling back to mock.");
    return { ...cfg, LLM_PROVIDER: "mock" };
  }
  return cfg;
}
