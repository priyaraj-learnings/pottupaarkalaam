'use client'

import { useEffect, useState } from 'react'

import { WhatsAppIcon } from '@/components/LookCard'
import { Button, Notice, Sheet, Spinner, useToast } from '@/components/ui'
import { api, apiBlob, errorMessage } from '@/lib/client/api'
import { blouseDesignName, hasBlouse } from '@/lib/client/blouseDesigns'
import { useCategoryName, useSourceName } from '@/lib/client/categoryNames'
import { useT, type Translate } from '@/lib/client/language'
import { shareImage } from '@/lib/client/share'
import { makeTailorSheet } from '@/lib/client/tailorSheet'
import type { LookView } from '@/lib/client/types'

type TailorGarment = { category: string; source: LookView['garments'][number]['source']; role: string; photoUrl: string | null }
type TailorData = { pictureUrl: string | null; garments: TailorGarment[]; blouseDesign: string | null }

const NOTES_MAX = 300
const MEASURE_MAX = 30

const MEASUREMENTS = [
  { key: 'bust', en: 'Bust', ta: 'மார்பளவு' },
  { key: 'waist', en: 'Waist', ta: 'இடுப்பளவு' },
  { key: 'hip', en: 'Hip', ta: 'ஹிப் அளவு' },
  { key: 'blouseLength', en: 'Blouse length', ta: 'ரவிக்கை நீளம்' },
  { key: 'sleeveLength', en: 'Sleeve length', ta: 'கை நீளம்' },
] as const

type MeasureKey = (typeof MEASUREMENTS)[number]['key']

async function download(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('not available')
  return response.blob()
}

function garmentLabel(garment: Pick<TailorGarment, 'category' | 'role'>, name: (code: string) => string, t: Translate) {
  if (garment.role === 'HIS') return `${t('His', 'ஆண்')}: ${name(garment.category)}`
  if (garment.role === 'HER') return `${t('Her', 'பெண்')}: ${name(garment.category)}`
  return name(garment.category)
}

// "Send to tailor": the picture, the fabric photos and the blouse design, with
// optional measurements and notes, shared as one picture (lib/client/tailorSheet.ts).
// Mounted while open, so every opening starts fresh.
export function TailorSheet({ look, onClose }: { look: Pick<LookView, 'id'>; onClose: () => void }) {
  const t = useT()
  const toast = useToast()
  const name = useCategoryName()
  const sourceName = useSourceName()
  const [data, setData] = useState<TailorData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [sizes, setSizes] = useState<Record<MeasureKey, string>>({ bust: '', waist: '', hip: '', blouseLength: '', sleeveLength: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    api<TailorData>(`/api/try-ons/${look.id}/tailor`)
      .then(result => { if (live) setData(result) })
      .catch(error => { if (live) setLoadError(errorMessage(error)) })
    return () => { live = false }
  }, [look.id])

  const fabrics = data?.garments.filter(garment => garment.photoUrl) ?? []
  const withBlouse = data ? hasBlouse(data.garments.map(garment => garment.category)) : false
  const garmentNames = data?.garments.map(garment => `${garmentLabel(garment, name, t)} (${sourceName(garment.source).toLowerCase()})`).join(', ') ?? ''

  async function share() {
    if (!data) return
    setBusy(true)
    try {
      // The signed link first; the app's own download if it has run out.
      const picture = await (data.pictureUrl ? download(data.pictureUrl) : Promise.reject(new Error('no link')))
        .catch(() => apiBlob(`/api/try-ons/${look.id}/download`))
      const fabricBlobs = (await Promise.all(fabrics.map(async garment => {
        try {
          return { blob: await download(garment.photoUrl as string), label: garmentLabel(garment, name, t) }
        } catch {
          return null
        }
      }))).filter((fabric): fabric is { blob: Blob; label: string } => fabric !== null)

      const details = [{ label: t('Clothes', 'உடைகள்'), value: garmentNames }]
      if (withBlouse) details.push({ label: t('Blouse design', 'ரவிக்கை வடிவமைப்பு'), value: blouseDesignName(data.blouseDesign, t) })
      const sheet = await makeTailorSheet({
        title: t('Stitching details · PottuPaarkalaam', 'தையல் விவரங்கள் · PottuPaarkalaam'),
        picture,
        fabrics: fabricBlobs,
        details,
        measurementsTitle: t('Measurements', 'அளவுகள்'),
        measurements: MEASUREMENTS.map(row => ({ label: t(row.en, row.ta), value: sizes[row.key] })),
        notesTitle: t('Notes for the tailor', 'தையல்காரருக்குக் குறிப்புகள்'),
        notes,
        footer: t('AI-made preview from PottuPaarkalaam: pp.inaivuit.com', 'PottuPaarkalaam-இல் AI செய்த முன்னோட்டம்: pp.inaivuit.com'),
      })
      const outcome = await shareImage(sheet, `pottupaarkalaam-tailor-${look.id.slice(0, 8)}.jpg`,
        t('Stitching details for my outfit: the fabric, how it should look (an AI-made preview from PottuPaarkalaam), and my measurements.',
          'என் உடைக்கான தையல் விவரங்கள்: துணி, எப்படி இருக்க வேண்டும் (PottuPaarkalaam-இல் AI செய்த முன்னோட்டம்), என் அளவுகள்.'))
      if (outcome === 'whatsapp') toast(t('Picture saved. Attach it in the WhatsApp chat that opened.', 'படம் சேமிக்கப்பட்டது. திறந்த WhatsApp உரையாடலில் அதை இணைத்து அனுப்புங்கள்.'))
      if (outcome !== 'cancelled') onClose()
    } catch (shareError) {
      toast(errorMessage(shareError), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open title={t('Send to tailor', 'தையல்காரருக்கு அனுப்பு')} onClose={onClose}>
      {loadError ? (
        <Notice tone="error">{loadError}</Notice>
      ) : !data ? (
        <div className="flex justify-center py-10 text-brand-600"><Spinner className="h-8 w-8" /></div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-stone-600">{t('One picture with the fabric, how it should look, and your measurements, to send to your tailor on WhatsApp.',
            'துணி, எப்படி இருக்க வேண்டும், உங்கள் அளவுகள்: எல்லாம் ஒரே படமாக, உங்கள் தையல்காரருக்கு WhatsApp-இல் அனுப்ப.')}</p>
          <div className="flex gap-2">
            {data.pictureUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.pictureUrl} alt={t('Your picture', 'உங்கள் படம்')} className="aspect-[2/3] w-[45%] shrink-0 rounded-2xl bg-stone-100 object-contain ring-1 ring-stone-200" />
            )}
            <ul className="grid min-w-0 flex-1 content-start gap-2">
              {fabrics.map((garment, index) => (
                <li key={index} className="overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={garment.photoUrl ?? ''} alt={t(`Fabric photo: ${name(garment.category)}`, `துணிப் புகைப்படம்: ${name(garment.category)}`)} className="aspect-square w-full bg-stone-100 object-contain" />
                  <p className="truncate px-2 py-1 text-xs font-bold">{garmentLabel(garment, name, t)}</p>
                </li>
              ))}
              {!fabrics.length && <li className="text-xs text-stone-500">{t('The clothes photos are no longer kept.', 'உடைகளின் புகைப்படங்கள் இப்போது இல்லை.')}</li>}
            </ul>
          </div>
          <div className="rounded-2xl bg-stone-50 p-3 text-sm">
            <p><b>{t('Clothes', 'உடைகள்')}:</b> {garmentNames}</p>
            {withBlouse && <p className="mt-1"><b>{t('Blouse design', 'ரவிக்கை வடிவமைப்பு')}:</b> {blouseDesignName(data.blouseDesign, t)}</p>}
          </div>
          <fieldset>
            <legend className="text-sm font-bold text-stone-700">{t('Measurements (optional)', 'அளவுகள் (விருப்பம்)')}</legend>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {MEASUREMENTS.map(row => (
                <label key={row.key} className="block text-xs font-bold text-stone-600">
                  {t(row.en, row.ta)}
                  <input type="text" value={sizes[row.key]} maxLength={MEASURE_MAX} placeholder={t('e.g. 34 inch', 'எ.கா. 34 இன்ச்')}
                    onChange={event => setSizes(current => ({ ...current, [row.key]: event.target.value }))}
                    className="mt-0.5 block w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-base font-normal" />
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm font-bold text-stone-700">
            {t('Notes for the tailor (optional)', 'தையல்காரருக்குக் குறிப்புகள் (விருப்பம்)')}
            <textarea value={notes} maxLength={NOTES_MAX} rows={3} onChange={event => setNotes(event.target.value)}
              placeholder={t('e.g. lining inside, hooks at the back', 'எ.கா. உள்ளே லைனிங், பின்புறம் ஹூக்')}
              className="mt-1 block w-full rounded-2xl border border-stone-300 bg-white p-3 text-base font-normal" />
            <span className="mt-0.5 block text-right text-xs font-normal text-stone-500">{notes.length}/{NOTES_MAX}</span>
          </label>
          <Button variant="whatsapp" busy={busy} onClick={() => void share()} className="w-full">
            <WhatsAppIcon /> {t('Share with tailor', 'தையல்காரருடன் பகிர்')}
          </Button>
        </div>
      )}
    </Sheet>
  )
}
