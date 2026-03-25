import { logger } from "./logger";

export interface AiProviderConfig {
  id: string;
  name: string;
  description: string;
  envKey: string;
  apiUrl: string;
  model: string;
}

const PROVIDERS: AiProviderConfig[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    description: "OpenAI's GPT-4o model",
    envKey: "OPENAI_API_KEY",
    apiUrl: "https://api.openai.com/v1/chat/completions",
    model: "gpt-4o",
  },
  {
    id: "claude",
    name: "Claude",
    description: "Anthropic's Claude model",
    envKey: "ANTHROPIC_API_KEY",
    apiUrl: "https://api.anthropic.com/v1/messages",
    model: "claude-sonnet-4-20250514",
  },
  {
    id: "gemini",
    name: "Gemini",
    description: "Google's Gemini model",
    envKey: "GOOGLE_GEMINI_API_KEY",
    apiUrl: "https://generativelanguage.googleapis.com/v1beta/models",
    model: "gemini-2.0-flash",
  },
  {
    id: "perplexity",
    name: "Perplexity",
    description: "Perplexity's Sonar model with web search",
    envKey: "PERPLEXITY_API_KEY",
    apiUrl: "https://api.perplexity.ai/chat/completions",
    model: "sonar-pro",
  },
];

export function getAvailableProviders() {
  return PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    available: !!process.env[p.envKey],
  }));
}

export function getProviderConfig(providerId: string): AiProviderConfig | undefined {
  return PROVIDERS.find((p) => p.id === providerId);
}

interface ChatMessage {
  role: string;
  content: string;
}

export async function* streamChatResponse(
  providerId: string,
  messages: ChatMessage[]
): AsyncGenerator<string> {
  const config = getProviderConfig(providerId);
  if (!config) {
    throw new Error(`Unknown provider: ${providerId}`);
  }

  const apiKey = process.env[config.envKey];
  if (!apiKey) {
    throw new Error(`API key not configured for provider: ${config.name}`);
  }

  if (providerId === "claude") {
    yield* streamClaude(config, apiKey, messages);
  } else if (providerId === "gemini") {
    yield* streamGemini(config, apiKey, messages);
  } else {
    yield* streamOpenAICompatible(config, apiKey, messages);
  }
}

async function* streamOpenAICompatible(
  config: AiProviderConfig,
  apiKey: string,
  messages: ChatMessage[]
): AsyncGenerator<string> {
  const response = await fetch(config.apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      stream: true,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    logger.error({ provider: config.id, status: response.status, error: errorText }, "AI provider API error");
    throw new Error(`${config.name} API error: ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);
      if (data === "[DONE]") return;

      try {
        const parsed = JSON.parse(data);
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) yield content;
      } catch {
        // skip unparseable lines
      }
    }
  }
}

async function* streamClaude(
  config: AiProviderConfig,
  apiKey: string,
  messages: ChatMessage[]
): AsyncGenerator<string> {
  const systemMessage = messages.find((m) => m.role === "system");
  const chatMessages = messages.filter((m) => m.role !== "system");

  const body: any = {
    model: config.model,
    max_tokens: 4096,
    messages: chatMessages,
    stream: true,
  };

  if (systemMessage) {
    body.system = systemMessage.content;
  }

  const response = await fetch(config.apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    logger.error({ provider: config.id, status: response.status, error: errorText }, "Claude API error");
    throw new Error(`Claude API error: ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);

      try {
        const parsed = JSON.parse(data);
        if (parsed.type === "content_block_delta" && parsed.delta?.text) {
          yield parsed.delta.text;
        }
      } catch {
        // skip
      }
    }
  }
}

async function* streamGemini(
  config: AiProviderConfig,
  apiKey: string,
  messages: ChatMessage[]
): AsyncGenerator<string> {
  const geminiMessages = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const url = `${config.apiUrl}/${config.model}:streamGenerateContent?alt=sse&key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents: geminiMessages,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    logger.error({ provider: config.id, status: response.status, error: errorText }, "Gemini API error");
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);

      try {
        const parsed = JSON.parse(data);
        const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) yield text;
      } catch {
        // skip
      }
    }
  }
}
