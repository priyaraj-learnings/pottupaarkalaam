'use client'

import { useState } from 'react'

import { BlouseDesignGrid, BlouseSketch } from '@/components/BlouseDesignPicker'
import { Button, Sheet } from '@/components/ui'
import { blouseDesignName } from '@/lib/client/blouseDesigns'
import { useCategoryName } from '@/lib/client/categoryNames'
import { useT } from '@/lib/client/language'
import type { LookView } from '@/lib/client/types'

export const MAX_MORE_DESIGNS = 3

// A finished saree or lehenga picture that can be made again with other
// blouse designs: its main garment and the design it was made with ('' = tailor's choice).
export type BlouseRedoOption = { look: LookView; category: string; design: string }

// "See this saree with other blouse designs": up to 3 more pictures of the same
// clothes and photo, one per chosen design, each a normal try.
export function MoreBlouseDesigns({ options, available, busy, onMake, onRecharge }: {
  options: BlouseRedoOption[]
  available: number
  busy: boolean
  onMake: (lookId: string, designs: string[]) => Promise<void>
  onRecharge: () => void
}) {
  const t = useT()
  const name = useCategoryName()
  const [open, setOpen] = useState(false)
  const [lookId, setLookId] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  if (!options.length) return null

  const current = options.find(option => option.look.id === lookId) ?? options[0]
  const each = current.look.credits
  const needed = picked.length * each
  const short = needed > available
  const garment = name(current.category)
  const garmentLower = garment.toLowerCase()

  function choose(id: string) {
    setLookId(id)
    setPicked([])
  }

  function toggle(code: string) {
    setPicked(list => list.includes(code) ? list.filter(item => item !== code) : list.length >= MAX_MORE_DESIGNS ? list : [...list, code])
  }

  async function make() {
    const designs = picked
    setOpen(false)
    setPicked([])
    await onMake(current.look.id, designs)
  }

  const creditsWord = (count: number) => count === 1 ? t('1 credit', '1 கிரெடிட்') : t(`${count} credits`, `${count} கிரெடிட்கள்`)

  return (
    <>
      <section className="flex items-center gap-3 rounded-3xl bg-gradient-to-br from-brand-50 to-marigold-50 p-3 ring-1 ring-brand-100">
        <span className="shrink-0 rounded-2xl bg-white p-1.5 text-brand-700 ring-1 ring-brand-100"><BlouseSketch neck="BOAT" sleeve="ELBOW" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-stone-900">{t(`See this ${garmentLower} with other blouse designs`, `இதே ${garment}, வேறு ரவிக்கை வடிவமைப்புகளில் பாருங்கள்`)}</p>
          <p className="text-xs text-stone-600">{t(`${creditsWord(each)} each, up to ${MAX_MORE_DESIGNS} designs`, `ஒவ்வொன்றுக்கும் ${creditsWord(each)}, ${MAX_MORE_DESIGNS} வடிவமைப்புகள் வரை`)}</p>
          <Button busy={busy} onClick={() => setOpen(true)} className="mt-2 min-h-10 px-3 text-sm">{t('Choose designs', 'வடிவமைப்புகளைத் தேர்ந்தெடு')}</Button>
        </div>
      </section>

      <Sheet open={open} title={t('Other blouse designs', 'வேறு ரவிக்கை வடிவமைப்புகள்')} onClose={() => setOpen(false)}>
        {options.length > 1 && (
          <>
            <p className="mb-2 text-sm font-bold text-stone-700">{t('Which picture?', 'எந்தப் படம்?')}</p>
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
              {options.map(option => (
                <button key={option.look.id} type="button" onClick={() => choose(option.look.id)} aria-pressed={option.look.id === current.look.id}
                  className={`h-24 w-16 shrink-0 overflow-hidden rounded-xl ring-2 ${option.look.id === current.look.id ? 'ring-brand-600' : 'ring-transparent opacity-60'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={option.look.imageUrl ?? ''} alt={name(option.category)} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </>
        )}
        <p className="mb-1 text-sm text-stone-600">
          {t(`Pick up to ${MAX_MORE_DESIGNS}. Each makes a new picture of the same ${garmentLower} and photo.`,
            `${MAX_MORE_DESIGNS} வரை தேர்ந்தெடுங்கள். ஒவ்வொன்றும் அதே ${garment}, அதே புகைப்படத்துடன் புதிய படம் தரும்.`)}
        </p>
        <p className="mb-3 text-xs text-stone-500">{t('This picture:', 'இந்தப் படம்:')} {blouseDesignName(current.design, t)}</p>
        <BlouseDesignGrid withTailorsChoice={false} hidden={current.design ? [current.design] : []}
          isSelected={code => picked.includes(code)} onPick={toggle}
          disabled={() => picked.length >= MAX_MORE_DESIGNS} />
        <div className="mt-4 flex items-center justify-between gap-2 px-1 text-sm">
          <span className="font-semibold text-stone-700">
            {t(`${picked.length} picture${picked.length === 1 ? '' : 's'} · ${creditsWord(needed)}`, `${picked.length} ${picked.length === 1 ? 'படம்' : 'படங்கள்'} · ${creditsWord(needed)}`)}
          </span>
          <span className={`font-bold ${short ? 'text-red-700' : 'text-stone-500'}`}>{t(`You have ${available}`, `உங்களிடம் ${available}`)}</span>
        </div>
        {short ? (
          <Button onClick={() => { setOpen(false); onRecharge() }} className="mt-2 w-full">{t('Recharge to make these', 'இவற்றைச் செய்ய ரீசார்ஜ் செய்')}</Button>
        ) : (
          <Button disabled={!picked.length} busy={busy} onClick={() => void make()} className="mt-2 w-full">
            ✨ {picked.length ? t(`Make ${picked.length} picture${picked.length === 1 ? '' : 's'}`, `${picked.length} ${picked.length === 1 ? 'படம்' : 'படங்கள்'} செய்`) : t('Pick a design', 'ஒரு வடிவமைப்பைத் தேர்ந்தெடு')}
          </Button>
        )}
      </Sheet>
    </>
  )
}
