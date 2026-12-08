import { handle, json } from '@/lib/server/http'
import { limitByAddress } from '@/lib/server/rateLimit'
import { readSessionCookie, refreshFromCookie, sessionCookie } from '@/lib/server/sessionCookie'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The browser lost its sign-in (e.g. iPhone Safari's 7-day cleanup): a fresh
// one from the "__session" cookie, or {"session": null}. POST, so the cookie
// (SameSite=Lax) is never sent from another website.
export async function POST(request: Request) {
  return handle(async () => {
    limitByAddress(request, 'restore-session', 30)
    const token = readSessionCookie(request.headers.get('cookie'))
    if (!token) return json({ session: null })
    const session = await refreshFromCookie(token)
    if (!session) return json({ session: null }, 200, { 'Set-Cookie': sessionCookie(null) })
    return json({ session }, 200, { 'Set-Cookie': sessionCookie(session.refresh_token) })
  })
}
