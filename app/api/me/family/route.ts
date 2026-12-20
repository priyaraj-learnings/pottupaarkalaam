import { requireUser } from '@/lib/server/auth'
import { familyOf, joinFamily, leaveFamily, sendFamilyCredits } from '@/lib/server/family'
import { handle, json } from '@/lib/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The family: as its account holder (members) or as a member (the holder).
export async function GET(request: Request) {
  return handle(async () => json(await familyOf(await requireUser(request))))
}

// {"action": "join", "code"} or {"action": "send", "memberId", "credits"}.
export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireUser(request)
    const body = await request.json().catch(() => null) as { action?: unknown } | null
    return json(body?.action === 'send' ? await sendFamilyCredits(user, body) : await joinFamily(user, body))
  })
}

// {} to leave a family, or {"memberId"} to remove a member from yours.
export async function DELETE(request: Request) {
  return handle(async () => json(await leaveFamily(await requireUser(request), await request.json().catch(() => null))))
}
