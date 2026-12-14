// Provider-agnostic AI client. Add a provider by implementing AiProvider and
// registering it in getProvider(). With no key configured getProvider() returns null and
// the function reports that AI isn't switched on (no fake output is ever produced).

export type AiResult = { text: string; tokensIn: number | null; tokensOut: number | null; truncated: boolean };

export interface AiProvider {
  name: string;
  model: string;
  complete(system: string, user: string): Promise<AiResult>;
}

class AnthropicProvider implements AiProvider {
  name = "anthropic";
  constructor(private apiKey: string, public model: string) {}
  async complete(system: string, user: string): Promise<AiResult> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 3000,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });
    if (!res.ok) throw new Error(`AI provider returned ${res.status}`);
    const body = await res.json();
    const block = Array.isArray(body.content) ? body.content.find((b: { type: string }) => b.type === "text") : null;
    return {
      text: typeof block?.text === "string" ? block.text : "",
      tokensIn: typeof body.usage?.input_tokens === "number" ? body.usage.input_tokens : null,
      tokensOut: typeof body.usage?.output_tokens === "number" ? body.usage.output_tokens : null,
      truncated: body.stop_reason === "max_tokens",
    };
  }
}

// Returns null when AI isn't configured.
export function getProvider(): AiProvider | null {
  const which = (Deno.env.get("AI_PROVIDER") ?? "mock").toLowerCase();
  if (which === "anthropic") {
    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) return null;
    return new AnthropicProvider(key, Deno.env.get("AI_MODEL") ?? "claude-sonnet-5-5");
  }
  return null;
}
