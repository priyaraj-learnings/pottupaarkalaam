import 'server-only'

import type { Account } from '@/lib/server/account'
import type { SignedInUser } from '@/lib/server/auth'
import { ApiError, dbError, UUID } from '@/lib/server/http'
import { formatMobile, isPhoneLoginEmail } from '@/lib/rules'
import { supabaseAdmin } from '@/lib/supabase/admin'

// =======================================================
// FAMILY: up to 3 family members join an account holder's
// family with the holder's code; the holder sends them paid
// credits. Members see the holder's name, the holder sees the
// members' names (email or mobile number only to the holder).
// =======================================================

type Person = { userId: string; name: string; contact: string | null }

async function person(userId: string, withContact: boolean): Promise<Person> {
  const [{ data: user }, { data: account }] = await Promise.all([
    supabaseAdmin.auth.admin.getUserById(userId),
    supabaseAdmin.from('accounts').select('phone').eq('user_id', userId).maybeSingle(),
  ])
  const meta = (user?.user?.user_metadata ?? {}) as Record<string, unknown>
  const email = user?.user?.email && !isPhoneLoginEmail(user.user.email) ? user.user.email : null
  const phone = (account?.phone as string | null) ?? null
  const name = typeof meta.full_name === 'string' ? meta.full_name : typeof meta.name === 'string' ? meta.name : null
  return {
    userId,
    name: name ?? (phone ? `+91 ${formatMobile(phone).slice(0, 3)}••••${phone.slice(-3)}` : 'Family member'),
    contact: withContact ? email ?? (phone ? `+91 ${formatMobile(phone)}` : null) : null,
  }
}

export async function familyOf(user: SignedInUser) {
  const { data: membership } = await supabaseAdmin.from('family_members').select('owner_id').eq('user_id', user.id).maybeSingle()
  if (membership) return { role: 'MEMBER' as const, holder: await person(membership.owner_id as string, false), members: [] as Person[] }
  const { data, error } = await supabaseAdmin.from('family_members').select('user_id').eq('owner_id', user.id).order('joined_at')
  if (error) throw dbError(error, 'Unable to load your family')
  return { role: 'HOLDER' as const, holder: null, members: await Promise.all((data ?? []).map(row => person(row.user_id as string, true))) }
}

const JOIN_ERRORS: Record<string, string> = {
  UNKNOWN_CODE: 'That family code is not right. Ask your family member for the 6-letter code in their account menu.',
  OWN_CODE: 'That is your own family code: share it with your family.',
  ALREADY_IN_FAMILY: 'You are already in a family. Leave it first.',
  HAS_FAMILY: 'Your own family has members, so you cannot join another one.',
  NOT_HOLDER: 'That person is a member of another family. Use the code of the family\'s account holder.',
  FAMILY_FULL: 'That family already has 3 members.',
}

// {"code"}
export async function joinFamily(user: SignedInUser, body: unknown) {
  const code = (body as { code?: unknown } | null)?.code
  if (typeof code !== 'string' || !/^[0-9A-Fa-f]{6}$/.test(code.trim())) throw new ApiError(400, 'INVALID_INPUT', JOIN_ERRORS.UNKNOWN_CODE)
  const { data, error } = await supabaseAdmin.rpc('join_family', { p_user_id: user.id, p_code: code.trim() })
  if (error) throw dbError(error, 'Unable to join the family')
  const result = data as { error?: string }
  if (result.error) throw new ApiError(400, result.error, JOIN_ERRORS[result.error] ?? 'Unable to join the family.')
  return familyOf(user)
}

// {"memberId", "credits"}: the holder sends paid credits.
export async function sendFamilyCredits(user: SignedInUser, body: unknown) {
  const input = (body ?? {}) as { memberId?: unknown; credits?: unknown }
  const credits = Number(input.credits)
  if (typeof input.memberId !== 'string' || !UUID.test(input.memberId) || !Number.isInteger(credits) || credits < 1 || credits > 1000) {
    throw new ApiError(400, 'INVALID_INPUT', 'Choose a family member and how many credits to send.')
  }
  const { data, error } = await supabaseAdmin.rpc('send_family_credits', { p_owner: user.id, p_member: input.memberId, p_credits: credits })
  if (error) throw dbError(error, 'Unable to send the credits')
  const result = data as { error?: string; credits?: number; account?: Account }
  if (result.error === 'NOT_ENOUGH_CREDITS') throw new ApiError(400, result.error, `You have ${result.credits} paid credits. Free credits cannot be sent.`)
  if (result.error) throw new ApiError(400, result.error, 'This person is not in your family.')
  return { account: result.account }
}

// {"memberId"} (the holder removes a member) or {} (a member leaves).
export async function leaveFamily(user: SignedInUser, body: unknown) {
  const memberId = (body as { memberId?: unknown } | null)?.memberId
  const query = typeof memberId === 'string' && UUID.test(memberId)
    ? supabaseAdmin.from('family_members').delete().eq('user_id', memberId).eq('owner_id', user.id)
    : supabaseAdmin.from('family_members').delete().eq('user_id', user.id)
  const { error } = await query
  if (error) throw dbError(error, 'Unable to update the family')
  return familyOf(user)
}
