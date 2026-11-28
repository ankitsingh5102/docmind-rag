import type { Config } from "../config.js";
import { AnthropicProvider } from "./anthropic.js";
import { MockProvider } from "./mock.js";
import type { LlmProvider } from "./types.js";

export function createProvider(cfg: Config): LlmProvider {
  return cfg.LLM_PROVIDER === "anthropic" ? new AnthropicProvider(cfg.ANTHROPIC_MODEL) : new MockProvider();
}
