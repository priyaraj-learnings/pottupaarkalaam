'use client'

import { BLOUSE_DESIGNS, TAILORS_CHOICE, type BlouseNeck, type BlouseSleeve } from '@/lib/client/blouseDesigns'
import { useT } from '@/lib/client/language'

// How long each sleeve is drawn (0: none).
const SLEEVE_LENGTH: Record<BlouseSleeve, number> = { NONE: 0, SHORT: 8, PUFF: 0, ELBOW: 14, THREE_QUARTER: 19, FULL: 25 }

const NECK_PATH: Record<BlouseNeck, string> = {
  BOAT: 'M17 8.5 Q24 11.5 31 8.5',
  HIGH: 'M21 7 Q24 8.5 27 7',
  ROUND: 'M20 8 Q24 15 28 8',
  V: 'M20 8 L24 17 L28 8',
  SWEETHEART: 'M19 9 Q20.5 16 24 13.5 Q27.5 16 29 9',
  COLLAR: 'M21 4.5 L27 4.5 L27 8 L21 8 Z',
  DEEP_BACK: 'M21 8 Q24 11 27 8',
}

// A small line drawing of a blouse: its neck and sleeves.
export function BlouseSketch({ neck, sleeve, className = 'h-10 w-12' }: { neck: BlouseNeck | null; sleeve: BlouseSleeve | null; className?: string }) {
  const length = sleeve ? SLEEVE_LENGTH[sleeve] : 8
  const reach = length * 0.5
  const drop = length * 0.85
  return (
    <svg viewBox="0 0 48 40" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
      {length > 0 && (
        <>
          <path d={`M16 8 L${16 - reach} ${8 + drop} L${19 - reach} ${10 + drop} L16 17 Z`} fill="currentColor" fillOpacity="0.12" />
          <path d={`M32 8 L${32 + reach} ${8 + drop} L${29 + reach} ${10 + drop} L32 17 Z`} fill="currentColor" fillOpacity="0.12" />
        </>
      )}
      {sleeve === 'PUFF' && (
        <>
          <ellipse cx="13.5" cy="11.5" rx="4" ry="4.5" fill="currentColor" fillOpacity="0.12" />
          <ellipse cx="34.5" cy="11.5" rx="4" ry="4.5" fill="currentColor" fillOpacity="0.12" />
        </>
      )}
      <path d="M16 8 L32 8 L33 31 Q24 34.5 15 31 Z" fill="currentColor" fillOpacity="0.12" />
      {neck ? <path d={NECK_PATH[neck]} /> : <text x="24" y="26" textAnchor="middle" fontSize="12" stroke="none" fill="currentColor">✂</text>}
      {neck === 'DEEP_BACK' && <path d="M20 10 Q24 27 28 10" strokeDasharray="2 2" />}
    </svg>
  )
}

// The designs as small cards. selected / onPick: one choice ('' = tailor's
// choice) or several (MoreBlouseDesigns); hidden codes are left out.
export function BlouseDesignGrid({ isSelected, onPick, withTailorsChoice = true, hidden = [], disabled }: {
  isSelected: (code: string) => boolean
  onPick: (code: string) => void
  withTailorsChoice?: boolean
  hidden?: readonly string[]
  disabled?: (code: string) => boolean
}) {
  const t = useT()
  const options = [
    ...(withTailorsChoice ? [{ code: '', en: TAILORS_CHOICE.en, ta: TAILORS_CHOICE.ta, neck: null, sleeve: null }] : []),
    ...BLOUSE_DESIGNS.filter(design => !hidden.includes(design.code)),
  ]
  return (
    <div className="grid grid-cols-3 gap-2">
      {options.map(option => {
        const chosen = isSelected(option.code)
        return (
          <button key={option.code || 'tailor'} type="button" aria-pressed={chosen} disabled={!chosen && disabled?.(option.code)} onClick={() => onPick(option.code)}
            className={`flex min-h-20 flex-col items-center justify-start gap-1 rounded-2xl px-1 py-2 text-center ring-1 transition disabled:opacity-40 ${chosen ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-stone-700 ring-stone-300'}`}>
            <BlouseSketch neck={option.neck} sleeve={option.sleeve} />
            <span className="text-[11px] font-bold leading-tight">{t(option.en, option.ta)}</span>
          </button>
        )
      })}
    </div>
  )
}

// "Blouse design (optional)" on the try-on screen, for a saree or lehenga.
export function BlouseDesignPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useT()
  return (
    <div>
      <p className="text-sm font-bold text-stone-700">{t('Blouse design (optional)', 'ரவிக்கை வடிவமைப்பு (விருப்பம்)')}</p>
      <p className="mb-2 text-xs text-stone-500">{t('See the saree with the blouse stitched this way. The colour and pattern stay as in your photo.',
        'ரவிக்கை இப்படித் தைத்தால் எப்படி இருக்கும் என்று பாருங்கள். நிறமும் வடிவமும் உங்கள் புகைப்படத்தில் உள்ளபடியே இருக்கும்.')}</p>
      <BlouseDesignGrid isSelected={code => code === value} onPick={onChange} />
    </div>
  )
}
