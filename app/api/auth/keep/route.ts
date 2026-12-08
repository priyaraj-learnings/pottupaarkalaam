import { requireUser } from '@/lib/server/auth'
import { ApiError, handle, json } from '@/lib/server/http'
import { sessionCookie, validRefreshToken } from '@/lib/server/sessionCookie'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// {"refreshToken"} from the signed-in browser: kept in the "__session" cookie,
// so the sign-in survives the browser clearing its storage
// (lib/server/sessionCookie.ts). Sent again after every token refresh.
export async function POST(request: Request) {
  return handle(async () => {
    await requireUser(request)
    const token = ((await request.json().catch(() => null)) as { refreshToken?: unknown } | null)?.refreshToken
    if (!validRefreshToken(token)) throw new ApiError(400, 'INVALID_INPUT', 'Invalid sign-in.')
    return json({ kept: true }, 200, { 'Set-Cookie': sessionCookie(token) })
  })
}

// Signing out: the cookie goes too.
export async function DELETE() {
  return json({ kept: false }, 200, { 'Set-Cookie': sessionCookie(null) })
}
