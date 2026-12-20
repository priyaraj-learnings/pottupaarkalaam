'use client'

import { useCallback, useEffect, useState } from 'react'

import { WhatsAppIcon } from '@/components/LookCard'
import { Button, Spinner, useToast } from '@/components/ui'
import { api, errorMessage } from '@/lib/client/api'
import { useLanguage, useT } from '@/lib/client/language'
import type { Account } from '@/lib/client/types'

// Family (account menu): the account holder shares paid credits with up to 3
// family members, who join with the holder's 6-character family code.

type Person = { userId: string; name: string; contact: string | null }
type Family = { role: 'HOLDER' | 'MEMBER'; holder: Person | null; members: Person[] }

const MAX_MEMBERS = 3

function SendCredits({ member, paidCredits, onAccount }: { member: Person; paidCredits: number; onAccount: (account: Account) => void }) {
  const toast = useToast()
  const t = useT()
  const [count, setCount] = useState('')
  const [busy, setBusy] = useState(false)
  const credits = Number(count)
  const valid = Number.isInteger(credits) && credits >= 1 && credits <= paidCredits

  async function send() {
    if (!valid) return
    setBusy(true)
    try {
      const result = await api<{ account: Account }>('/api/me/family', { method: 'POST', json: { action: 'send', memberId: member.userId, credits } })
      if (result.account) onAccount(result.account)
      setCount('')
      toast(t(`${credits} credits sent to ${member.name}.`, `${member.name}-க்கு ${credits} கிரெடிட்கள் அனுப்பப்பட்டன.`))
    } catch (sendError) {
      toast(errorMessage(sendError), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (paidCredits < 1) {
    return <p className="text-xs text-stone-500">{t('Recharge to send them paid credits.', 'கட்டண கிரெடிட்களை அனுப்ப ரீசார்ஜ் செய்யுங்கள்.')}</p>
  }
  return (
    <div className="flex items-center gap-2">
      <input inputMode="numeric" value={count} placeholder={t(`1 to ${paidCredits}`, `1 முதல் ${paidCredits}`)}
        aria-label={t(`Credits to send to ${member.name}`, `${member.name}-க்கு அனுப்ப வேண்டிய கிரெடிட்கள்`)}
        onChange={event => setCount(event.target.value.replace(/\D/g, '').slice(0, 4))}
        className="min-h-10 w-24 min-w-0 rounded-xl border border-stone-300 px-3 text-base outline-none focus:border-brand-500" />
      <Button variant="secondary" busy={busy} disabled={!valid} onClick={() => void send()} className="min-h-10 flex-1 px-3 text-sm">
        {t('Send credits', 'கிரெடிட் அனுப்பு')}
      </Button>
    </div>
  )
}

export default function FamilyCard({ account, onAccount }: { account: Account; onAccount: (account: Account) => void }) {
  const toast = useToast()
  const t = useT()
  const ta = useLanguage() === 'ta'
  const [family, setFamily] = useState<Family | null>(null)
  const [loadError, setLoadError] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    try {
      setFamily(await api<Family>('/api/me/family'))
      setLoadError('')
    } catch (error) {
      setLoadError(errorMessage(error))
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0)
    return () => clearTimeout(timer)
  }, [load])

  async function change(key: string, run: () => Promise<Family>, done?: string) {
    setBusy(key)
    try {
      setFamily(await run())
      if (done) toast(done)
      return true
    } catch (changeError) {
      toast(errorMessage(changeError), 'error')
      return false
    } finally {
      setBusy('')
    }
  }

  const join = () => change('join', () => api<Family>('/api/me/family', { method: 'POST', json: { action: 'join', code } }),
    t('You joined the family.', 'நீங்கள் குடும்பத்தில் சேர்ந்துவிட்டீர்கள்.')).then(joined => {
    if (joined) setCode('')
  })
  const leave = () => {
    if (!window.confirm(t('Leave this family? You keep the credits you already have.', 'இந்தக் குடும்பத்திலிருந்து விலகவா? ஏற்கெனவே உள்ள கிரெடிட்கள் உங்களிடமே இருக்கும்.'))) return
    void change('leave', () => api<Family>('/api/me/family', { method: 'DELETE', json: {} }), t('You left the family.', 'நீங்கள் குடும்பத்திலிருந்து விலகிவிட்டீர்கள்.'))
  }
  const remove = (member: Person) => {
    if (!window.confirm(t(`Remove ${member.name} from your family?`, `${member.name}-ஐ உங்கள் குடும்பத்திலிருந்து நீக்கவா?`))) return
    void change(`remove-${member.userId}`, () => api<Family>('/api/me/family', { method: 'DELETE', json: { memberId: member.userId } }))
  }

  const familyCode = account.familyCode.toUpperCase()
  const site = typeof window === 'undefined' ? '' : window.location.origin
  const invite = ta
    ? `PottuPaarkalaam-இல் என் குடும்பத்தில் சேருங்கள்: புடவை, ரவிக்கை, துணியை உங்கள் மேல் அணிந்து பாருங்கள். ${site} -இல் உள்நுழைந்து, கணக்கு → குடும்பம் என்பதில் இந்தக் குறியீட்டை உள்ளிடுங்கள்: ${familyCode}`
    : `Join my family on PottuPaarkalaam: see sarees, blouses and fabric on you before you buy or stitch. Sign in at ${site} and enter this code in Account → Family: ${familyCode}`

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(familyCode)
      toast(t('Family code copied.', 'குடும்பக் குறியீடு நகலெடுக்கப்பட்டது.'))
    } catch {
      toast(t(`Your family code: ${familyCode}`, `உங்கள் குடும்பக் குறியீடு: ${familyCode}`))
    }
  }

  const joinForm = (
    <div className="space-y-1.5 border-t border-stone-100 pt-3">
      <p className="text-sm font-bold">{t('Join a family', 'ஒரு குடும்பத்தில் சேருங்கள்')}</p>
      <div className="flex gap-2">
        <input value={code} autoComplete="off" autoCapitalize="characters" placeholder={t('6-character code', '6 எழுத்துக் குறியீடு')}
          aria-label={t('Family code', 'குடும்பக் குறியீடு')}
          onChange={event => setCode(event.target.value.replace(/[^0-9a-z]/gi, '').slice(0, 6).toUpperCase())}
          className="min-h-10 min-w-0 flex-1 rounded-xl border border-stone-300 px-3 font-mono text-base tracking-widest outline-none focus:border-brand-500" />
        <Button variant="secondary" busy={busy === 'join'} disabled={code.length !== 6} onClick={() => void join()} className="min-h-10 shrink-0 px-4 text-sm">
          {t('Join', 'சேர்')}
        </Button>
      </div>
    </div>
  )

  return (
    <div className="space-y-3 rounded-2xl p-4 ring-1 ring-stone-200">
      <div>
        <p className="text-sm font-bold">👨‍👩‍👧 {t('Family', 'குடும்பம்')}</p>
        <p className="text-xs text-stone-600">{t('Share your paid credits with up to 3 family members. Free credits stay with each person.', 'உங்கள் கட்டண கிரெடிட்களை 3 குடும்ப உறுப்பினர்கள் வரை பகிரலாம். இலவச கிரெடிட்கள் ஒவ்வொருவரிடமும் அவரவருக்கே இருக்கும்.')}</p>
      </div>

      {!family ? (
        loadError
          ? <div className="flex items-center justify-between gap-2 text-sm text-red-700"><span className="min-w-0">{loadError}</span><Button variant="ghost" onClick={() => void load()} className="min-h-10 shrink-0 text-sm">{t('Try again', 'மீண்டும் முயற்சி செய்')}</Button></div>
          : <Spinner className="h-5 w-5 text-brand-600" />
      ) : family.role === 'MEMBER' ? (
        <div className="space-y-2">
          <p className="text-sm text-stone-700">
            {t(`You are in ${family.holder?.name ?? 'a'}’s family. They can send you credits.`, `நீங்கள் ${family.holder?.name ?? ''} அவர்களின் குடும்பத்தில் உள்ளீர்கள். அவர் உங்களுக்குக் கிரெடிட்கள் அனுப்பலாம்.`)}
          </p>
          <Button variant="danger" busy={busy === 'leave'} onClick={leave} className="min-h-10 w-full text-sm">{t('Leave family', 'குடும்பத்திலிருந்து விலகு')}</Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl bg-brand-50 p-3 ring-1 ring-brand-100">
            <p className="text-sm text-stone-700">
              {t('Your family code:', 'உங்கள் குடும்பக் குறியீடு:')} <b className="select-all font-mono text-lg tracking-widest text-brand-800">{familyCode}</b>
            </p>
            <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
              <a href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-3 text-sm font-bold text-white shadow-sm">
                <WhatsAppIcon /> {t('Share on WhatsApp', 'WhatsApp-இல் பகிர்')}
              </a>
              <Button variant="secondary" onClick={() => void copyCode()} className="min-h-10 px-3 text-sm">{t('Copy', 'நகலெடு')}</Button>
            </div>
          </div>

          {family.members.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-stone-500">
                {t(`Family members (${family.members.length} of ${MAX_MEMBERS}) · you have ${account.credits} paid credits`, `குடும்ப உறுப்பினர்கள் (${MAX_MEMBERS}-இல் ${family.members.length}) · உங்களிடம் ${account.credits} கட்டண கிரெடிட்கள்`)}
              </p>
              <ul className="space-y-2">
                {family.members.map(member => (
                  <li key={member.userId} className="space-y-2 rounded-xl bg-stone-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">{member.name}</span>
                        {member.contact && <span className="block truncate text-xs text-stone-500">{member.contact}</span>}
                      </span>
                      <button type="button" disabled={busy === `remove-${member.userId}`} onClick={() => remove(member)}
                        className="min-h-8 shrink-0 rounded-full px-2 text-xs font-bold text-red-700 underline disabled:opacity-50">
                        {t('Remove', 'நீக்கு')}
                      </button>
                    </div>
                    <SendCredits member={member} paidCredits={account.credits} onAccount={onAccount} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {family.members.length === 0 && joinForm}
        </div>
      )}
    </div>
  )
}
