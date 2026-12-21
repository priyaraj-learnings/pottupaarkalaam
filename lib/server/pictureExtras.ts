import 'server-only'

import { randomUUID } from 'node:crypto'

import type { SignedInUser } from '@/lib/server/auth'
import { ApiError, dbError, UUID } from '@/lib/server/http'
import { PHOTO_BUCKET } from '@/lib/rules'
import { supabaseAdmin } from '@/lib/supabase/admin'

// =======================================================
// A finished picture's extras: the "Send to tailor" sheet and
// the public gallery of customers' pictures.
// =======================================================

const SIGNED_SECONDS = 30 * 60
const GALLERY_BUCKET = 'showcase'

type LookRow = { id: string; user_id: string; status: string; image_path: string | null; garments: Array<{ index: number; category: string; source: string; role: string }>; batch_id: string; removed_at: string | null }

async function ownLook(user: SignedInUser, lookId: string) {
  if (!UUID.test(lookId)) throw new ApiError(404, 'NOT_FOUND', 'This picture is no longer available.')
  const { data, error } = await supabaseAdmin.from('looks').select('id, user_id, status, image_path, garments, batch_id, removed_at')
    .eq('id', lookId).eq('user_id', user.id).maybeSingle()
  if (error) throw dbError(error, 'Unable to load the picture')
  const look = data as LookRow | null
  if (!look || look.removed_at || look.status !== 'COMPLETED' || !look.image_path) throw new ApiError(404, 'NOT_FOUND', 'This picture is no longer available.')
  return look
}

// The picture, the clothes photos it was made from, and the blouse design, for
// the customer's "Send to tailor" sheet (made on the phone).
export async function tailorSheet(user: SignedInUser, lookId: string) {
  const look = await ownLook(user, lookId)
  const { data: batch } = await supabaseAdmin.from('try_on_batches').select('garment_paths, blouse_design, purged_at').eq('id', look.batch_id).maybeSingle()
  const garmentPaths = (batch?.garment_paths as string[] | null) ?? []
  const paths = [look.image_path as string, ...look.garments.map(garment => garmentPaths[garment.index]).filter(Boolean)]
  const { data: signed } = await supabaseAdmin.storage.from(PHOTO_BUCKET).createSignedUrls(paths, SIGNED_SECONDS)
  const url = (path: string) => signed?.find(item => item.path === path)?.signedUrl ?? null
  return {
    pictureUrl: url(look.image_path as string),
    garments: look.garments.map(garment => ({ category: garment.category, source: garment.source, role: garment.role, photoUrl: garmentPaths[garment.index] ? url(garmentPaths[garment.index]) : null })),
    blouseDesign: (batch?.blouse_design as string | null) ?? null,
  }
}

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------

const publicUrl = (path: string) => supabaseAdmin.storage.from(GALLERY_BUCKET).getPublicUrl(path).data.publicUrl

// {"consent": true}: the customer offers this picture for the public gallery.
// A copy is kept (the original is deleted with the try); the admin approves it.
export async function offerToGallery(user: SignedInUser, lookId: string, body: unknown) {
  if ((body as { consent?: unknown } | null)?.consent !== true) {
    throw new ApiError(400, 'CONSENT_REQUIRED', 'Tick that you agree to the picture being shown publicly.')
  }
  const look = await ownLook(user, lookId)
  const { count } = await supabaseAdmin.from('showcase').select('id', { count: 'exact', head: true }).eq('user_id', user.id)
  if ((count ?? 0) >= 10) throw new ApiError(400, 'TOO_MANY', 'You have shared 10 pictures already. Remove one first.')
  const { data: file, error: downloadError } = await supabaseAdmin.storage.from(PHOTO_BUCKET).download(look.image_path as string)
  if (downloadError || !file) throw dbError(downloadError, 'Unable to copy the picture')
  const path = `gallery/${randomUUID()}.jpg`
  const { error: uploadError } = await supabaseAdmin.storage.from(GALLERY_BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: 'image/jpeg' })
  if (uploadError) throw dbError(uploadError, 'Unable to copy the picture')
  const { error } = await supabaseAdmin.from('showcase').insert({ user_id: user.id, look_id: look.id, path })
  if (error) {
    await supabaseAdmin.storage.from(GALLERY_BUCKET).remove([path]).catch(() => undefined)
    if (/duplicate|unique/i.test(error.message)) throw new ApiError(409, 'ALREADY_SHARED', 'This picture is already shared.')
    throw dbError(error, 'Unable to share the picture')
  }
  return { status: 'PENDING' }
}

// The customer withdraws it (at any time): removed from the gallery at once.
export async function withdrawFromGallery(user: SignedInUser, lookId: string) {
  if (!UUID.test(lookId)) throw new ApiError(404, 'NOT_FOUND', 'Not shared.')
  const { data, error } = await supabaseAdmin.from('showcase').delete().eq('user_id', user.id).eq('look_id', lookId).select('path')
  if (error) throw dbError(error, 'Unable to remove the picture')
  const paths = (data ?? []).map(row => row.path as string)
  if (paths.length) await supabaseAdmin.storage.from(GALLERY_BUCKET).remove(paths).catch(() => undefined)
  return { status: null }
}

// Every gallery copy of a person (account deletion).
export async function removeGalleryOf(userId: string) {
  const { data } = await supabaseAdmin.from('showcase').select('path').eq('user_id', userId)
  const paths = (data ?? []).map(row => row.path as string)
  if (paths.length) await supabaseAdmin.storage.from(GALLERY_BUCKET).remove(paths).catch(() => undefined)
}

// The customer's own looks that are in the gallery (for their picture cards).
export async function galleryStatusFor(userId: string, lookIds: string[]) {
  if (!lookIds.length) return new Map<string, string>()
  const { data } = await supabaseAdmin.from('showcase').select('look_id, status').eq('user_id', userId).in('look_id', lookIds)
  return new Map((data ?? []).map(row => [row.look_id as string, row.status as string]))
}

// The welcome page's gallery: approved pictures, newest first.
export async function publicGallery() {
  const { data, error } = await supabaseAdmin.from('showcase').select('id, path').eq('status', 'APPROVED')
    .order('reviewed_at', { ascending: false }).limit(12)
  if (error) throw dbError(error, 'Unable to load the gallery')
  return (data ?? []).map(row => ({ id: row.id as string, url: publicUrl(row.path as string) }))
}

// /admin: everything waiting, then the approved ones.
export async function adminGallery() {
  const { data, error } = await supabaseAdmin.from('showcase').select('id, path, status, created_at, consent_at')
    .neq('status', 'REJECTED').order('status', { ascending: false }).order('created_at', { ascending: false }).limit(100)
  if (error) throw dbError(error, 'Unable to load the gallery')
  return (data ?? []).map(row => ({ id: row.id as string, url: publicUrl(row.path as string), status: row.status as string, createdAt: row.created_at as string, consentAt: row.consent_at as string }))
}

// {"id", "action": "approve" | "reject"}. Rejected copies are deleted.
export async function reviewGallery(adminId: string, body: unknown) {
  const input = (body ?? {}) as { id?: unknown; action?: unknown }
  if (typeof input.id !== 'string' || !UUID.test(input.id) || (input.action !== 'approve' && input.action !== 'reject')) {
    throw new ApiError(400, 'INVALID_INPUT', 'Unknown picture or action.')
  }
  if (input.action === 'approve') {
    const { error } = await supabaseAdmin.from('showcase').update({ status: 'APPROVED', reviewed_at: new Date().toISOString(), reviewed_by: adminId }).eq('id', input.id)
    if (error) throw dbError(error, 'Unable to approve the picture')
  } else {
    const { data, error } = await supabaseAdmin.from('showcase').delete().eq('id', input.id).select('path')
    if (error) throw dbError(error, 'Unable to reject the picture')
    const paths = (data ?? []).map(row => row.path as string)
    if (paths.length) await supabaseAdmin.storage.from(GALLERY_BUCKET).remove(paths).catch(() => undefined)
  }
  return adminGallery()
}
