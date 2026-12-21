import { loadSettings } from '@/lib/server/account'
import { handle, json } from '@/lib/server/http'
import { publicGallery } from '@/lib/server/pictureExtras'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The welcome page's "real pictures from our customers" and the Google rating.
export async function GET() {
  return handle(async () => {
    const [pictures, settings] = await Promise.all([publicGallery(), loadSettings()])
    return json({ pictures, rating: settings.googleRating, reviewUrl: settings.googleReviewUrl }, 200, { 'Cache-Control': 'public, max-age=300' })
  })
}
