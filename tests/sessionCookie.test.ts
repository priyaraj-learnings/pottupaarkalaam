import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { readSessionCookie, sessionCookie, validRefreshToken } from '@/lib/server/sessionCookie'

describe('stay signed in', () => {
  it('keeps the sign-in only in a server-only, secure cookie Firebase Hosting passes on', () => {
    const cookie = sessionCookie('abcdEFGH1234')
    expect(cookie).toMatch(/^__session=abcdEFGH1234; Path=\/api\/auth; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/)
    expect(sessionCookie(null)).toContain('Max-Age=0')
  })

  it('reads it back from the Cookie header, and nothing else', () => {
    expect(readSessionCookie('a=1; __session=abcdEFGH1234; b=2')).toBe('abcdEFGH1234')
    expect(readSessionCookie('a=1')).toBeNull()
    expect(readSessionCookie(null)).toBeNull()
    expect(readSessionCookie('__session=bad value;')).toBeNull()
    expect(validRefreshToken('short')).toBe(false)
  })
})
