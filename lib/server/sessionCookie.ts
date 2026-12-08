import 'server-only'

import { createClient } from '@supabase/supabase-js'

import { ApiError } from '@/lib/server/http'

// =======================================================
// STAY SIGNED IN
//
// The sign-in lives in the browser's storage (lib/supabase/
// browser.ts). iPhone Safari deletes a website's storage after
// 7 days without a visit, which signed people out. So the app
// also keeps the sign-in's refresh token in a cookie only this
// server can read (HttpOnly, Secure, SameSite=Lax), and gets
// the sign-in back from it when the browser lost it. Signing
// out deletes it. Firebase Hosting passes only a cookie named
// "__session" to the app, hence the name.
// =======================================================

export const SESSION_COOKIE = '__session'
const MAX_AGE_SECONDS = 400 * 86_400
const COOKIE_PATH = '/api/auth'

export function sessionCookie(refreshToken: string | null) {
  return refreshToken
    ? `${SESSION_COOKIE}=${encodeURIComponent(refreshToken)}; Path=${COOKIE_PATH}; Max-Age=${MAX_AGE_SECONDS}; HttpOnly; Secure; SameSite=Lax`
    : `${SESSION_COOKIE}=; Path=${COOKIE_PATH}; Max-Age=0; HttpOnly; Secure; SameSite=Lax`
}

export function readSessionCookie(header: string | null) {
  for (const part of (header ?? '').split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === SESSION_COOKIE) {
      try {
        const value = decodeURIComponent(rest.join('='))
        return validRefreshToken(value) ? value : null
      } catch {
        return null
      }
    }
  }
  return null
}

export function validRefreshToken(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 8 && value.length <= 2000 && /^[A-Za-z0-9._~+/=-]+$/.test(value)
}

// The browser's sign-in, exchanged for a fresh one (the old refresh token stops
// working, as with the browser's own hourly refresh).
export async function refreshFromCookie(refreshToken: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!url || !anonKey) throw new ApiError(503, 'NOT_CONFIGURED', 'Sign-in is not set up.')
  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await client.auth.refreshSession({ refresh_token: refreshToken })
  if (error || !data.session) return null
  return { access_token: data.session.access_token, refresh_token: data.session.refresh_token }
}
