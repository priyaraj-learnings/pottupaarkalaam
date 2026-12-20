'use client'

import { Button, formatInr } from '@/components/ui'
import { useLanguage, useT } from '@/lib/client/language'
import type { Plan } from '@/lib/client/types'

// PottuPaarkalaam Plus and the occasion packs, at the top of Recharge.

// The end of Plus as a Date while it is still running, else null.
export function plusActiveUntil(plusUntil: string | null): Date | null {
  if (!plusUntil) return null
  const until = new Date(plusUntil)
  return Number.isNaN(until.getTime()) || until.getTime() <= Date.now() ? null : until
}

// "8 Jan 2027" / "8 ஜன., 2027".
export function formatDay(date: Date, ta: boolean) {
  return date.toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function PlanCards({ plans, selectedCode, plusActive, onChoose }: {
  plans: Plan[]
  selectedCode: string | null
  // Plus running: the buttons extend it.
  plusActive: boolean
  onChoose: (plan: Plan) => void
}) {
  const t = useT()
  const ta = useLanguage() === 'ta'
  if (plans.length === 0) return null

  return (
    <div className="space-y-2">
      <ul className="space-y-3 pt-2">
        {plans.map((plan, index) => {
          const selected = plan.code === selectedCode
          return (
            <li key={plan.code}
              className={`relative rounded-2xl border-2 p-3 ${selected ? 'border-brand-500 bg-brand-50' : index === 0 ? 'border-marigold-400 bg-marigold-50' : 'border-stone-200 bg-white'}`}>
              {index === 0 && (
                <span className="absolute -top-2.5 left-3 rounded-full bg-marigold-400 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-marigold-900 shadow-sm">
                  ⭐ {t('Most popular', 'அதிகம் வாங்கப்படுவது')}
                </span>
              )}
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 text-base font-black leading-snug text-stone-900">{ta ? plan.nameTa || plan.name : plan.name}</p>
                <p className="shrink-0 text-xl font-black text-brand-800">{formatInr(plan.priceInr)}</p>
              </div>
              <p className="mt-0.5 text-sm font-bold text-stone-700">
                {t(`${plan.credits} ${plan.credits === 1 ? 'picture' : 'pictures'}`, `${plan.credits} படங்கள்`)}
                {plan.days > 0 && <> · {t(`valid ${plan.days} days`, `${plan.days} நாட்கள் செல்லும்`)}</>}
              </p>
              {(ta ? plan.descriptionTa || plan.description : plan.description) && (
                <p className="mt-1 text-xs text-stone-600">{ta ? plan.descriptionTa || plan.description : plan.description}</p>
              )}
              <Button variant={selected ? 'primary' : 'secondary'} aria-pressed={selected} onClick={() => onChoose(plan)} className="mt-2 min-h-10 w-full text-sm">
                {selected
                  ? `✓ ${t('Chosen', 'தேர்ந்தெடுக்கப்பட்டது')}`
                  : plusActive ? t(`Extend: add ${plan.days > 0 ? `another ${plan.days} days` : 'more'}`, `நீட்டி: ${plan.days > 0 ? `இன்னும் ${plan.days} நாட்கள்` : 'மேலும்'} சேர்`) : t('Choose', 'தேர்ந்தெடு')}
              </Button>
            </li>
          )
        })}
      </ul>
      <p className="text-center text-xs text-stone-500">{t('No automatic renewal: buy again when you want.', 'தானாகப் புதுப்பிக்கப்படாது: வேண்டும்போது மீண்டும் வாங்குங்கள்.')}</p>
    </div>
  )
}
