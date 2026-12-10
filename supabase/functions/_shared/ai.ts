// Provider-agnostic AI client. Add a provider by implementing AiProvider and
// registering it in getProvider(). With no key configured the mock is used, so the
// whole app works (and is honest about it) before any paid key exists.

export interface AiProvider {
  name: string;
  complete(system: string, user: string): Promise<string>;
}

class AnthropicProvider implements AiProvider {
  name = "anthropic";
  constructor(private apiKey: string, private model: string) {}
  async complete(system: string, user: string): Promise<string> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 1500,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });
    if (!res.ok) throw new Error(`AI provider returned ${res.status}`);
    const body = await res.json();
    const block = Array.isArray(body.content) ? body.content.find((b: { type: string }) => b.type === "text") : null;
    return typeof block?.text === "string" ? block.text : "";
  }
}

// Returns null when AI isn't configured (mock mode).
export function getProvider(): AiProvider | null {
  const which = (Deno.env.get("AI_PROVIDER") ?? "mock").toLowerCase();
  if (which === "anthropic") {
    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) return null;
    return new AnthropicProvider(key, Deno.env.get("AI_MODEL") ?? "claude-sonnet-5-5");
  }
  return null;
}
