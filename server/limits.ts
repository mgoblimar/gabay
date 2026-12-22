/** A basic visitor limit, so one person can't use up the AI credits by accident.
    A visitor is an internet address, which a whole classroom may share, so it
    leaves room for about 20 vaults.
    It lives in this server's memory: it resets on restart and isn't shared
    between copies of the server. AI_MODE=off is the real emergency brake. */

export const MAX_REQUESTS = 300
const WINDOW_MS = 10 * 60 * 1000

const recentRequests = new Map<string, number[]>()

export function allowRequest(visitor: string, now: number): boolean {
  for (const [key, times] of recentRequests) {
    if (now - (times.at(-1) ?? 0) > WINDOW_MS) recentRequests.delete(key)
  }
  const recent = (recentRequests.get(visitor) ?? []).filter((time) => now - time <= WINDOW_MS)
  if (recent.length >= MAX_REQUESTS) return false
  recentRequests.set(visitor, [...recent, now])
  return true
}

/** Gives one request back, for when the AI was still starting and did no work. */
export function returnRequest(visitor: string): void {
  recentRequests.set(visitor, (recentRequests.get(visitor) ?? []).slice(0, -1))
}
