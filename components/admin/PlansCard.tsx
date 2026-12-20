'use client'

import { useEffect, useState } from 'react'

import { Button, Card, Notice, Spinner, useToast } from '@/components/ui'
import { api, errorMessage } from '@/lib/client/api'

// /admin Settings → Prices & features: Plus and occasion packs
// (app/api/admin/plans). Saved one plan at a time, not with "Save settings".

type Plan = {
  code: string
  name: string
  nameTa: string
  description: string
  descriptionTa: string
  priceInr: number
  credits: number
  days: number
  active?: boolean
}

// The form keeps numbers as text while they are typed.
type Draft = {
  code: string
  name: string
  nameTa: string
  description: string
  descriptionTa: string
  priceInr: string
  credits: string
  days: string
  active: boolean
  sort: string
  isNew: boolean
}

const draftOf = (plan: Plan, index: number): Draft => ({
  code: plan.code,
  name: plan.name,
  nameTa: plan.nameTa,
  description: plan.description,
  descriptionTa: plan.descriptionTa,
  priceInr: String(plan.priceInr),
  credits: String(plan.credits),
  days: String(plan.days),
  active: Boolean(plan.active),
  sort: String(index + 1),
  isNew: false,
})

const inputClass = 'mt-1 min-h-11 w-full rounded-xl border border-stone-300 px-3 font-normal'

function PlanEditor({ initial, onSaved, onCancel }: { initial: Draft; onSaved: (plans: Plan[]) => void; onCancel?: () => void }) {
  const toast = useToast()
  const [draft, setDraft] = useState(initial)
  const [busy, setBusy] = useState(false)
  const set = (key: keyof Draft, value: string | boolean) => setDraft(current => ({ ...current, [key]: value }))

  const price = Number(draft.priceInr)
  const credits = Number(draft.credits)
  const perPicture = price > 0 && credits > 0 ? (price / credits).toFixed(2).replace(/\.00$/, '') : null

  async function save() {
    setBusy(true)
    try {
      const result = await api<{ plans: Plan[] }>('/api/admin/plans', {
        method: 'POST',
        json: {
          code: draft.code.trim().toUpperCase(),
          name: draft.name,
          nameTa: draft.nameTa,
          description: draft.description,
          descriptionTa: draft.descriptionTa,
          priceInr: Number(draft.priceInr),
          credits: Number(draft.credits),
          days: Number(draft.days),
          active: draft.active,
          sort: Number(draft.sort) || 0,
        },
      })
      toast(`Plan ${draft.code.trim().toUpperCase()} saved.`)
      onSaved(result.plans)
    } catch (saveError) {
      toast(errorMessage(saveError), 'error')
    } finally {
      setBusy(false)
    }
  }

  const text = (key: 'name' | 'nameTa' | 'description' | 'descriptionTa', label: string, long = false) => (
    <label className="block text-sm font-bold text-stone-700">
      {label}
      {long
        ? <textarea value={draft[key]} onChange={event => set(key, event.target.value)} rows={2} maxLength={key === 'description' ? 300 : 400}
            className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 font-normal" />
        : <input value={draft[key]} onChange={event => set(key, event.target.value)} maxLength={key === 'name' ? 60 : 80} className={inputClass} />}
    </label>
  )
  const number = (key: 'priceInr' | 'credits' | 'days' | 'sort', label: string) => (
    <label className="block text-sm font-bold text-stone-700">
      {label}
      <input value={draft[key]} onChange={event => set(key, event.target.value)} inputMode="numeric" className={inputClass} />
    </label>
  )

  return (
    <div className={`space-y-3 rounded-2xl p-3 ring-1 ${draft.active ? 'bg-emerald-50/50 ring-emerald-200' : 'bg-stone-50 ring-stone-200'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {draft.isNew ? (
          <label className="block text-sm font-bold text-stone-700">
            Code (capital letters, digits or _; cannot be changed later)
            <input value={draft.code} onChange={event => set('code', event.target.value.toUpperCase())} maxLength={20} placeholder="e.g. DIWALI"
              autoCapitalize="characters" autoComplete="off" className={`${inputClass} font-mono`} />
          </label>
        ) : (
          <p className="font-mono text-sm font-bold text-stone-900">{draft.code}</p>
        )}
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${draft.active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'}`}>
          {draft.active ? 'On sale' : 'Off'}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {text('name', 'Name (English)')}
        {text('nameTa', 'Name (Tamil)')}
        {text('description', 'Description (English)', true)}
        {text('descriptionTa', 'Description (Tamil)', true)}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        {number('priceInr', 'Price (₹)')}
        {number('credits', 'Pictures (credits)')}
        {number('days', 'Days')}
        {number('sort', 'Position in the list')}
      </div>
      <p className="text-xs text-stone-500">
        {perPicture ? <>= ₹{perPicture} per picture</> : 'Fill in the price and pictures to see the price per picture.'}
      </p>
      <label className="flex items-start gap-3 rounded-xl bg-white p-3 text-sm text-stone-700 ring-1 ring-stone-200">
        <input type="checkbox" checked={draft.active} onChange={event => set('active', event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
        <span><b>On sale</b> (customers see it on Recharge)</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" busy={busy} onClick={() => void save()} className="min-h-10 text-sm">Save</Button>
        {onCancel && <Button type="button" variant="ghost" disabled={busy} onClick={onCancel} className="min-h-10 text-sm">Cancel</Button>}
      </div>
    </div>
  )
}

export function PlansCard() {
  const toast = useToast()
  const [plans, setPlans] = useState<Plan[] | null>(null)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    api<{ plans: Plan[] }>('/api/admin/plans').then(result => setPlans(result.plans)).catch(error => toast(errorMessage(error), 'error'))
  }, [toast])

  const newDraft: Draft = {
    code: '', name: '', nameTa: '', description: '', descriptionTa: '', priceInr: '', credits: '', days: '30',
    active: false, sort: String((plans?.length ?? 0) + 1), isNew: true,
  }

  return (
    <Card title="Plans and occasion packs">
      <div className="space-y-3 text-sm text-stone-700">
        <p>
          Plans are bought like a recharge for exactly their price. When the payment is approved the customer gets the
          credits and Plus perks (HD pictures, pictures kept 30 days, 4th and 5th photo) for the plan&rsquo;s days. No
          automatic renewal.
        </p>
        <Notice tone="warning">
          Two plans are ready but off: <b>PLUS</b> (₹149, 30 pictures, 30 days) and <b>WEDDING</b> (₹349, 80 pictures, 60
          days). Check the prices against Settings → AI costs before turning them on, because HD pictures cost more to make.
        </Notice>
        <p className="text-xs text-stone-500">Plans are never deleted (recharges refer to them): untick &ldquo;On sale&rdquo; to stop selling one.</p>
        {plans === null ? <Spinner className="h-6 w-6 text-brand-600" /> : (
          <div className="space-y-3">
            {plans.length === 0 && <p className="text-stone-500">No plans yet.</p>}
            {plans.map((plan, index) => (
              <PlanEditor key={`${plan.code}-${JSON.stringify(plan)}-${index}`} initial={draftOf(plan, index)} onSaved={setPlans} />
            ))}
            {adding ? (
              <PlanEditor initial={newDraft} onSaved={result => { setPlans(result); setAdding(false) }} onCancel={() => setAdding(false)} />
            ) : (
              <Button type="button" variant="secondary" onClick={() => setAdding(true)} className="min-h-10 text-sm">Add a plan</Button>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
