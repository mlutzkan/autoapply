import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | undefined;

export function getClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY is not set. Copy .env.example to .env and fill it in.");
    }
    client = new Anthropic({ apiKey });
  }
  return client;
}

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5";

export async function extractJson<T>(prompt: string, system: string): Promise<T> {
  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 2048,
    system,
    messages: [{ role: "user", content: prompt }],
  });
  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Expected a text response from Claude");
  }
  const match = textBlock.text.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error(`Could not find JSON in response: ${textBlock.text}`);
  }
  return JSON.parse(match[0]) as T;
}
