import { requireUser } from '@/lib/server/auth'
import { handle, json } from '@/lib/server/http'
import { tailorSheet } from '@/lib/server/pictureExtras'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// What the "Send to tailor" sheet shows: the picture, its clothes photos and blouse design.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => json(await tailorSheet(await requireUser(request), (await params).id)))
}
