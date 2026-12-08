'use client'

import type { Session } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabase/browser'

// The sign-in's backup in a server-only cookie (lib/server/sessionCookie.ts):
// saved whenever the sign-in changes, used when the browser lost it, deleted
// on sign-out.

let lastSaved: string | null = null

export function saveSignInBackup(session: Session) {
  if (!session.refresh_token || session.refresh_token === lastSaved) return
  lastSaved = session.refresh_token
  void fetch('/api/auth/keep', {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: session.refresh_token }),
    credentials: 'same-origin',
  }).then(response => {
    if (!response.ok) lastSaved = null
  }, () => {
    lastSaved = null
  })
}

// True when the sign-in came back (supabase then reports SIGNED_IN).
export async function restoreSignIn() {
  try {
    const response = await fetch('/api/auth/restore', { method: 'POST', credentials: 'same-origin', cache: 'no-store' })
    if (!response.ok) return false
    const { session } = await response.json() as { session: { access_token: string; refresh_token: string } | null }
    if (!session) return false
    lastSaved = session.refresh_token
    const { error } = await supabase.auth.setSession(session)
    return !error
  } catch {
    return false
  }
}

export async function forgetSignInBackup() {
  lastSaved = null
  await fetch('/api/auth/keep', { method: 'DELETE', credentials: 'same-origin' }).catch(() => undefined)
}
