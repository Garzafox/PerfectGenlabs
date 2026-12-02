/* The one call to OpenRouter, the single AI provider of the portal. Only action files import adapters. */

const URL = 'https://openrouter.ai/api/v1/chat/completions'

export type JsonSchema = Record<string, unknown>

export class ProviderError extends Error {}

/* Sends one system and one user message and returns the parsed JSON answer. The answer must match `schema`
   (structured outputs), but the caller still checks each value. */
export async function chatJson({
  apiKey,
  model,
  system,
  user,
  schemaName,
  schema,
}: {
  apiKey: string
  model: string
  system: string
  user: string
  schemaName: string
  schema: JsonSchema
}): Promise<unknown> {
  const response = await fetch(URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'X-Title': 'Genlabs Studio' },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_schema', json_schema: { name: schemaName, strict: true, schema } },
    }),
  })
  const text = await response.text()
  if (!response.ok) {
    throw new ProviderError(`OpenRouter HTTP ${response.status}: ${text.slice(0, 300)}`)
  }
  const parsed: { choices?: { message?: { content?: string } }[] } = JSON.parse(text)
  const content = parsed.choices?.[0]?.message?.content
  if (!content) {
    throw new ProviderError('OpenRouter returned no message.')
  }
  try {
    return JSON.parse(content)
  } catch {
    throw new ProviderError(`OpenRouter returned text that is not JSON: ${content.slice(0, 200)}`)
  }
}
