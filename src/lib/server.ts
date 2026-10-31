/**
 * Conversa com o servidor do jogo (api/rpc.ts na Vercel), que é quem fala com o banco Neon.
 * No navegador o endereço é o próprio site. Nos scripts em Node (npm run e2e) é KARLMONEY_URL
 * ou, sem ela, o site local do `npm run dev`.
 */
const env: Partial<Record<string, string>> = (import.meta as { env?: Record<string, string> }).env ?? {}
const inBrowser = typeof window !== 'undefined'
const base = inBrowser
  ? (env.VITE_API_URL ?? '')
  : ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.KARLMONEY_URL ??
    'http://localhost:5173')

export const RPC_URL = `${base.replace(/\/$/, '')}/api/rpc`

export class ServerError extends Error {}

export async function callServer<T>(op: string, args?: Record<string, unknown>, init?: { keepalive?: boolean }): Promise<T> {
  let response: Response
  try {
    response = await fetch(RPC_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ op, args: args ?? {} }),
      keepalive: init?.keepalive,
    })
  } catch (e) {
    // Falha de rede: o texto segue o padrão "Failed to fetch" que `friendly` reconhece.
    throw new ServerError((e as Error).message || 'Failed to fetch')
  }
  let body: { data?: T; error?: string } | null = null
  try {
    body = await response.json()
  } catch {
    body = null
  }
  if (!response.ok || !body || body.error) {
    throw new ServerError(body?.error ?? `Failed to fetch (HTTP ${response.status})`)
  }
  return body.data as T
}
