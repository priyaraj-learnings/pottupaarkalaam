import { handleAdmin } from '@/lib/server/auth'
import { loadPlans } from '@/lib/server/account'
import { ApiError, dbError, json } from '@/lib/server/http'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return handleAdmin(request, async () => json({ plans: await loadPlans(true) }))
}

// {"code", "name", "nameTa", "description", "descriptionTa", "priceInr", "credits", "days", "active"}:
// add or change a plan (Plus or an occasion pack). Plans are never deleted
// (recharges refer to them): turn one off instead.
export async function POST(request: Request) {
  return handleAdmin(request, async () => {
    const input = (await request.json().catch(() => null) ?? {}) as Record<string, unknown>
    const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
    const whole = (value: unknown, label: string, min: number, max: number) => {
      const number = Number(value)
      if (!Number.isInteger(number) || number < min || number > max) throw new ApiError(400, 'INVALID_INPUT', `${label} must be a whole number from ${min} to ${max}.`)
      return number
    }
    const code = text(input.code, 20).toUpperCase()
    if (!/^[A-Z0-9_]{2,20}$/.test(code)) throw new ApiError(400, 'INVALID_INPUT', 'The plan code is 2-20 capital letters, digits or _ (e.g. PLUS, WEDDING).')
    const name = text(input.name, 60)
    if (!name) throw new ApiError(400, 'INVALID_INPUT', 'Give the plan a name.')
    const row = {
      code, name, name_ta: text(input.nameTa, 80), description: text(input.description, 300), description_ta: text(input.descriptionTa, 400),
      price_inr: whole(input.priceInr, 'Price', 1, 100_000), credits: whole(input.credits, 'Credits', 1, 2000),
      days: whole(input.days, 'Days', 1, 366), active: input.active === true, sort: whole(input.sort ?? 0, 'Order', 0, 100),
    }
    const { error } = await supabaseAdmin.from('plans').upsert(row, { onConflict: 'code' })
    if (error) throw dbError(error, 'Unable to save the plan')
    return json({ plans: await loadPlans(true) })
  })
}
