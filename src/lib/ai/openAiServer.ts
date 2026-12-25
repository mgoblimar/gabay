import { z } from 'zod'
import type { ChatAnswer, ChatRequest } from './askJson.js'

/** Talks to any server with the OpenAI API, straight from the browser: Ollama or
    LM Studio on the student's computer, or a server of their own. */

export interface OpenAiServer {
  kind: 'local' | 'own'
  url: string
  model: string
  key?: string
}

const TIMEOUT_MS = 180_000

const ChatReply = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullish() }), finish_reason: z.string().nullish() })).min(1),
})
const ModelList = z.object({ data: z.array(z.object({ id: z.string() })) })

export async function completeOnServer(server: OpenAiServer, request: ChatRequest, signal?: AbortSignal): Promise<ChatAnswer> {
  if (!server.model.trim()) throw new Error('Choose a model for this AI in Settings.')
  const reply = ChatReply.safeParse(await ask(server, '/chat/completions', signal, { model: server.model.trim(), ...request }))
  const choice = reply.data?.choices[0]
  if (!choice) throw new Error('This AI answered in a way Gabay does not understand. Check the address in Settings.')
  return { text: choice.message.content ?? '', wasCutOff: choice.finish_reason === 'length' }
}

export async function listModels(server: OpenAiServer, signal?: AbortSignal): Promise<string[]> {
  const list = ModelList.safeParse(await ask(server, '/models', signal))
  if (!list.success) throw new Error('This address did not list any models. Check that it ends in /v1.')
  return list.data.data.map(({ id }) => id)
}

async function ask(server: OpenAiServer, path: string, signal?: AbortSignal, body?: unknown): Promise<unknown> {
  const base = serverAddress(server.url)
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(`${base}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(server.key?.trim() && { Authorization: `Bearer ${server.key.trim()}` }),
      },
      body: body && JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      // Tells Chrome this call is meant for this computer, so it asks the student.
      ...(isThisComputer(new URL(base)) && { targetAddressSpace: 'loopback' }),
    } as RequestInit)
  } catch (cause) {
    signal?.throwIfAborted()
    if (timeout.aborted) throw new Error('This AI took too long to answer. Try a smaller model.', { cause })
    throw new Error(server.kind === 'local' ? NOT_LOCAL : NOT_OWN, { cause })
  }
  if (!response.ok) throw new Error(await problemOf(response, server))
  const answer: unknown = await response.json().catch(() => null)
  signal?.throwIfAborted()
  return answer
}

const NOT_LOCAL = 'Gabay could not reach the AI on this computer. Check that Ollama or LM Studio is running and that it allows this site (see the tip in Settings).'
const NOT_OWN = 'Gabay could not reach your server. Check the address, that it is awake, and that it allows requests from websites (CORS).'

async function problemOf(response: Response, { model, kind }: OpenAiServer): Promise<string> {
  const text = await response.text().catch(() => '')
  if (/context length|context size|too many tokens/i.test(text)) return 'That is too much text for this AI to read at once. Try fewer pages.'
  if (response.status === 403 && kind === 'local') return 'The AI on this computer refused this site. Follow the tip about allowing it in Settings.'
  if (response.status === 401 || response.status === 403) return 'Your server did not accept the key. Check it in Settings.'
  if (response.status === 404) return `This AI has no model called "${model}", or the address is wrong. Check both in Settings.`
  if (response.status === 503) return 'This AI is still starting. Wait a little and try again.'
  return `This AI had a problem (error ${response.status}). Please try again.`
}

const isThisComputer = ({ hostname }: URL) => ['localhost', '127.0.0.1', '[::1]'].includes(hostname)

/** Accepts what people paste: spaces, a last slash, or the whole chat address. */
export function serverAddress(text: string): string {
  let url: URL
  try {
    url = new URL(text.trim())
  } catch {
    throw new Error('Enter the full address of the AI in Settings, like http://localhost:11434/v1.')
  }
  const isAllowed = url.protocol === 'https:' || (url.protocol === 'http:' && isThisComputer(url))
  if (!isAllowed) throw new Error('The address must start with https://, unless the AI is on this computer.')
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '').replace(/\/chat\/completions$/, '')
}
