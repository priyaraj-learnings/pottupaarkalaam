import { requireUser } from '@/lib/server/auth'
import { handle, json } from '@/lib/server/http'
import { offerToGallery, withdrawFromGallery } from '@/lib/server/pictureExtras'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// {"consent": true}: offer this picture for the public gallery (the admin approves it).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser(request)
    return json(await offerToGallery(user, (await params).id, await request.json().catch(() => null)))
  })
}

// Take it out of the gallery.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => json(await withdrawFromGallery(await requireUser(request), (await params).id)))
}
