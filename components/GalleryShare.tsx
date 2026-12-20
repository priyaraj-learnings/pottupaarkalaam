'use client'

import { useState } from 'react'

import { Button, Sheet, useToast } from '@/components/ui'
import { api, errorMessage } from '@/lib/client/api'
import { useT } from '@/lib/client/language'

// "Share in our gallery" for a finished picture: offered with the customer's
// consent, shown once the admin approves it, removable at any time. Renders
// small inline links for the card's row of links.
export function GalleryShare({ lookId, status, onStatus, linkClass }: {
  lookId: string
  status: string | null
  onStatus: (status: string | null) => void
  linkClass: string
}) {
  const t = useT()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function share() {
    setBusy(true)
    try {
      const result = await api<{ status: string | null }>(`/api/try-ons/${lookId}/gallery`, { method: 'POST', json: { consent: true } })
      onStatus(result.status ?? 'PENDING')
      setOpen(false)
      toast(t('Thank you! We will check it before it is shown.', 'நன்றி! காட்டும் முன் நாங்கள் சரிபார்ப்போம்.'))
    } catch (shareError) {
      toast(errorMessage(shareError), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await api(`/api/try-ons/${lookId}/gallery`, { method: 'DELETE' })
      onStatus(null)
      toast(t('Removed from our gallery.', 'எங்கள் கேலரியிலிருந்து நீக்கப்பட்டது.'))
    } catch (removeError) {
      toast(errorMessage(removeError), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (status) {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-1.5 text-xs font-semibold text-emerald-700">
        <span>🖼️ {status === 'APPROVED' ? t('In our gallery', 'எங்கள் கேலரியில்') : t('In gallery (waiting for approval)', 'கேலரியில் (ஒப்புதலுக்குக் காத்திருக்கிறது)')}</span>
        <button type="button" disabled={busy} onClick={() => void remove()} className={linkClass}>{t('Remove', 'நீக்கு')}</button>
      </span>
    )
  }

  return (
    <>
      <button type="button" onClick={() => { setConsent(false); setOpen(true) }} className={linkClass}>{t('Share in our gallery', 'எங்கள் கேலரியில் பகிர்')}</button>
      <Sheet open={open} title={t('Share in our gallery', 'எங்கள் கேலரியில் பகிர்')} onClose={() => setOpen(false)}>
        <div className="space-y-3 text-sm text-stone-700">
          <p>{t('Your picture may be shown on the PottuPaarkalaam website and in our ads, with your face. Your name is never shown. You can remove it any time.',
            'உங்கள் படம் PottuPaarkalaam இணையதளத்திலும் எங்கள் விளம்பரங்களிலும் உங்கள் முகத்துடன் காட்டப்படலாம். உங்கள் பெயர் ஒருபோதும் காட்டப்படாது. எப்போது வேண்டுமானாலும் அதை நீக்கலாம்.')}</p>
          <p className="text-xs text-stone-500">{t('We check every picture before it is shown. Up to 10 pictures.', 'காட்டும் முன் ஒவ்வொரு படத்தையும் நாங்கள் சரிபார்ப்போம். 10 படங்கள் வரை.')}</p>
          <label className="flex items-start gap-2 rounded-2xl bg-stone-50 p-3 font-semibold">
            <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            <span>{t('I agree that this picture, with my face, may be shown publicly as above.', 'மேலே சொன்னபடி, என் முகத்துடன் இந்தப் படம் பொதுவில் காட்டப்படலாம் என்று ஒப்புக்கொள்கிறேன்.')}</span>
          </label>
          <Button disabled={!consent} busy={busy} onClick={() => void share()} className="w-full">{t('Share in our gallery', 'எங்கள் கேலரியில் பகிர்')}</Button>
        </div>
      </Sheet>
    </>
  )
}
