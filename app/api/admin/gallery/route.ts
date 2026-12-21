import { handleAdmin } from '@/lib/server/auth'
import { json } from '@/lib/server/http'
import { adminGallery, reviewGallery } from '@/lib/server/pictureExtras'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return handleAdmin(request, async () => json({ pictures: await adminGallery() }))
}

// {"id", "action": "approve" | "reject"}
export async function POST(request: Request) {
  return handleAdmin(request, async admin => json({ pictures: await reviewGallery(admin.id, await request.json().catch(() => null)) }))
}
