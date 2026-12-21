'use client'

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'

import { GalleryCard } from '@/components/admin/GalleryCard'
import { SampleModelsCard, ShopsCard } from '@/components/admin/GrowthCards'
import { PlansCard } from '@/components/admin/PlansCard'
import { SubTabs, useSubTab, type SubTab } from '@/components/admin/SubTabs'
import type { Overview } from '@/components/admin/types'
import { Button, Card, formatWhen, Notice, Spinner, useToast } from '@/components/ui'
import { api, errorMessage } from '@/lib/client/api'
import { gmailForwarderScript } from '@/lib/gmailForwarder'
import { parseUpiQr } from '@/lib/upi'

// Reads the text inside a photo or screenshot of a QR code, in the browser.
async function readQrPhoto(file: File) {
  const { default: jsQR } = await import('jsqr')
  const bitmap = await createImageBitmap(file)
  for (const size of [1200, 800, 1600]) {
    const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const context = canvas.getContext('2d')
    if (!context) break
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const image = context.getImageData(0, 0, canvas.width, canvas.height)
    const code = jsQR(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' })
    if (code?.data) return code.data
  }
  return null
}

// The business's own UPI QR: its text gives the pay links the same merchant
// details (lib/upi.ts upiLink).
function UpiQrField({ value, upiId, onChange }: { value: string; upiId: string; onChange: (value: string) => void }) {
  const toast = useToast()
  const photo = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const qr = parseUpiQr(value)
  const matches = qr && upiId.trim() && qr.pa.toLowerCase() === upiId.trim().toLowerCase()

  async function picked(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setReading(true)
    try {
      const text = await readQrPhoto(file)
      if (!text || !parseUpiQr(text)) {
        toast('No UPI QR found in that photo. Take it straight on, close up, and try again.', 'error')
        return
      }
      onChange(text)
      toast('QR read. Check the UPI ID matches, then Save settings.')
    } catch {
      toast('That photo could not be read. Try a screenshot of the QR.', 'error')
    } finally {
      setReading(false)
    }
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm font-bold text-stone-700">
        Your business UPI QR (recommended)
        <textarea value={value} onChange={event => onChange(event.target.value)} rows={3} spellCheck={false}
          placeholder="upi://pay?pa=…&pn=…&mc=…" className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-xs font-normal" />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" busy={reading} onClick={() => photo.current?.click()} className="min-h-10 text-sm">📷 Read it from a photo of the QR</Button>
        {value && <button type="button" onClick={() => onChange('')} className="text-sm font-semibold text-stone-500 underline">Clear</button>}
      </div>
      <input ref={photo} type="file" accept="image/*" className="hidden" onChange={picked} />
      {value && !qr && <Notice tone="warning">This is not UPI QR text: it must start with upi://pay?pa=</Notice>}
      {qr && !matches && <Notice tone="warning">This QR is for <b>{qr.pa}</b>. Put the same UPI ID in the box above.</Notice>}
      {qr && matches && (
        <Notice tone="success">
          Business QR for <b>{qr.payeeName ?? qr.pa}</b>{qr.merchantCode ? <> (merchant category {qr.merchantCode})</> : null}. The pay
          buttons and QR will carry its merchant details.
        </Notice>
      )}
      <p className="text-xs text-stone-500">
        A photo or screenshot of the QR your bank or Google Pay for Business gave you. Its merchant details make UPI apps
        treat a recharge as a payment to your business, not a plain link (fewer &ldquo;risky payment&rdquo; warnings).
      </p>
    </div>
  )
}

// MSG91 widget IDs are long codes such as 34686b716a33363035353831, never a
// name with spaces or without digits.
const looksLikeWidgetId = (value: string) => /^[A-Za-z0-9]{12,}$/.test(value.trim()) && /\d/.test(value)

// section: the sub-tab shown. Every card stays in the form, so "Save settings"
// saves the fields of all sub-tabs.
function SettingsForm({ overview, onSaved, section }: { overview: Overview; onSaved: () => void; section: SettingsSection }) {
  const show = (part: SettingsSection) => (section === part ? '' : 'hidden')
  const toast = useToast()
  const { settings, aiRates, phoneLogin } = overview
  const [form, setForm] = useState<Record<string, string>>({
    upiId: settings.upiId ?? '',
    upiQrText: settings.upiQrText ?? '',
    upiAppButtons: String(settings.upiAppButtons),
    payeeName: settings.payeeName ?? '',
    supportContact: settings.supportContact ?? '',
    ...Object.fromEntries(Object.entries(settings.pricing).map(([key, value]) => [key, String(value)])),
    ...Object.fromEntries(Object.entries(aiRates).map(([key, value]) => [key, String(value)])),
    msg91WidgetId: phoneLogin.widgetId,
    msg91TokenAuth: phoneLogin.tokenAuth,
    msg91AuthKey: '',
    telegramBotToken: '',
    coupleEnabled: String(settings.couple.enabled),
    extraPhotosEnabled: String(settings.extraPhotos.enabled),
    extraPhotoCredits: String(settings.extraPhotos.credits),
    coupleCredits: String(settings.couple.credits),
    referralCredits: String(settings.referralCredits),
    referralMaxPerPerson: String(settings.referralMaxPerPerson),
    starterPackInr: String(settings.starterPack?.amountInr ?? 0),
    starterPackCredits: String(settings.starterPack?.credits ?? 0),
    googleReviewUrl: settings.googleReviewUrl ?? '',
    googleRating: settings.googleRating ? String(settings.googleRating.rating) : '',
    googleRatingCount: settings.googleRating ? String(settings.googleRating.count) : '',
    paymentSenders: overview.paymentSms.senders.join(', '),
    gstin: settings.gstin ?? '',
  })
  const [busy, setBusy] = useState(false)

  const field = (key: string, label: string, props: Record<string, string> = {}) => (
    <label className="block text-sm font-bold text-stone-700">
      {label}
      <input value={form[key] ?? ''} onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))}
        className="mt-1 min-h-11 w-full rounded-xl border border-stone-300 px-3 font-normal" {...props} />
    </label>
  )

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await api('/api/admin', { method: 'PATCH', json: form })
      toast('Settings saved.')
      onSaved()
    } catch (saveError) {
      toast(errorMessage(saveError), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Card title="Where customers pay" className={show('payments')}>
        <div className="space-y-3">
          {!settings.upiId && <Notice tone="warning">No UPI ID yet: customers see &ldquo;Recharge is opening soon&rdquo; instead of the pay button and QR.</Notice>}
          <Notice tone="info">Use inaivu IT&rsquo;s <b>business</b> UPI ID. After saving, make a ₹50 test recharge from your own phone and check the money reaches the right account.</Notice>
          <div className="grid gap-3 sm:grid-cols-2">
            {field('upiId', 'UPI ID', { placeholder: 'inaivuit@okaxis', autoComplete: 'off', autoCapitalize: 'none' })}
            {field('payeeName', 'Payee name (shown in the UPI app)', { placeholder: 'inaivu IT' })}
            {field('supportContact', 'Help contact shown to customers', { placeholder: 'WhatsApp 9xxxxxxxxx or email' })}
          </div>
          <UpiQrField value={form.upiQrText ?? ''} upiId={form.upiId ?? ''} onChange={value => setForm(current => ({
            ...current,
            upiQrText: value,
            // Fill the UPI ID and name from the QR when they are empty.
            upiId: current.upiId || parseUpiQr(value)?.pa || '',
            payeeName: current.payeeName || parseUpiQr(value)?.payeeName || '',
          }))} />
          <label className="flex items-start gap-3 rounded-xl bg-stone-50 p-3 text-sm text-stone-700">
            <input type="checkbox" checked={form.upiAppButtons === 'true'} onChange={event => setForm(current => ({ ...current, upiAppButtons: String(event.target.checked) }))}
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            <span>
              <b>Show &ldquo;pay with PhonePe / Paytm / Google Pay&rdquo; buttons on phones.</b> Leave this off until your
              business UPI ID is verified: UPI declines button (link) payments to an unverified business (&ldquo;Payment
              failed as per UPI risk policy&rdquo;) but accepts a scan of its QR. While it is off, phones show &ldquo;Save QR
              to gallery&rdquo; and how to scan it from the UPI app.
            </span>
          </label>
        </div>
      </Card>

      <Card title="Prices and free credits" className={show('prices')}>
        <div className="grid gap-3 sm:grid-cols-2">
          {field('freeCreditsPerMonth', 'Free credits a month', { inputMode: 'numeric' })}
          {field('standardRateInr', 'Price per credit (₹)', { inputMode: 'numeric' })}
          {field('bulkRateInr', 'Bulk price per credit (₹)', { inputMode: 'numeric' })}
          {field('bulkMinRechargeInr', 'Bulk price from a recharge of (₹)', { inputMode: 'numeric' })}
          {field('minRechargeInr', 'Smallest recharge (₹)', { inputMode: 'numeric' })}
          {field('maxRechargeInr', 'Largest recharge (₹)', { inputMode: 'numeric' })}
        </div>
      </Card>

      <Card title="Extra photos for paying customers" className={show('prices')}>
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            A try takes up to 3 clothes photos. Customers with a recharge approved this month can choose 4 or 5; the 4th and
            5th pictures cost extra credits each, from paid credits only (never the free ones). A failed picture gives its
            credits back.
          </p>
          <label className="flex items-start gap-3 rounded-xl bg-stone-50 p-3 text-sm text-stone-700">
            <input type="checkbox" checked={form.extraPhotosEnabled === 'true'} onChange={event => setForm(current => ({ ...current, extraPhotosEnabled: String(event.target.checked) }))}
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            <span><b>Offer a 4th and 5th photo to customers who recharged this month</b></span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {field('extraPhotoCredits', 'Extra credits for each 4th and 5th picture', { inputMode: 'numeric' })}
          </div>
          {Number(form.extraPhotoCredits) > 0 && Number(form.standardRateInr) > 0 && (
            <p className="text-xs text-stone-500">
              = {1 + Number(form.extraPhotoCredits)} credits a picture, ₹{(1 + Number(form.extraPhotoCredits)) * Number(form.standardRateInr)} at the
              standard price. 4 photos = {4 + Number(form.extraPhotoCredits)} credits, 5 photos = {5 + 2 * Number(form.extraPhotoCredits)} credits.
            </p>
          )}
        </div>
      </Card>

      <Card title="Couple pictures" className={show('prices')}>
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            A &ldquo;Couple&rdquo; tab: his garment and photo, her garment and photo, and one picture of the two of them.
            Customers see it after turning on &ldquo;Couple pictures&rdquo; in their account menu. It uses paid credits only
            (never the free ones), and the credits come back if the picture fails.
          </p>
          <label className="flex items-start gap-3 rounded-xl bg-stone-50 p-3 text-sm text-stone-700">
            <input type="checkbox" checked={form.coupleEnabled === 'true'} onChange={event => setForm(current => ({ ...current, coupleEnabled: String(event.target.checked) }))}
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            <span><b>Offer couple pictures</b></span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {field('coupleCredits', 'Credits per couple picture', { inputMode: 'numeric' })}
          </div>
          {Number(form.coupleCredits) > 0 && Number(form.standardRateInr) > 0 && (
            <p className="text-xs text-stone-500">
              = ₹{Number(form.coupleCredits) * Number(form.standardRateInr)} a picture at the standard price
              {Number(form.bulkRateInr) > 0 && Number(form.bulkRateInr) !== Number(form.standardRateInr) && <>, ₹{Number(form.coupleCredits) * Number(form.bulkRateInr)} at the bulk price</>}.
              It sends 4 photos to the AI instead of 2, so it costs a little more to make than a single picture (see the cost reports).
            </p>
          )}
        </div>
      </Card>

      <Card title="Receipts" className={show('payments')}>
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            Every approved recharge gets a numbered receipt (PP-2026-000001) that the customer can open and print from
            Recharge. It shows the firm&rsquo;s name and address. Add your GSTIN once you are registered for GST; until then the
            receipt says the firm is not registered and no GST is charged.
          </p>
          {field('gstin', 'GSTIN (optional)', { placeholder: '33ABCDE1234F1Z5', maxLength: '15' })}
        </div>
      </Card>

      <Card title="Trusted bank senders (automatic payment check)" className={show('payments')}>
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            Only alerts from these senders can approve a recharge by themselves: your bank&rsquo;s SMS sender ID (6 letters,
            e.g. <b>HDFCBK</b>) and its alert email address (e.g. <b>alerts@hdfcbank.net</b>), separated by commas. Empty: alerts
            are ignored and you approve every recharge under Payments. Emails must also pass Gmail&rsquo;s check that they really
            came from the bank (the Gmail script below does this).
          </p>
          {field('paymentSenders', 'Trusted senders', { placeholder: 'HDFCBK, alerts@hdfcbank.net' })}
        </div>
      </Card>

      <Card title="Starter pack (first recharge)" className={show('prices')}>
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            A small first recharge, so new customers try paying once: shown at the top of Recharge, and when free pictures run
            out, until the customer&rsquo;s first recharge. It may be below the smallest recharge. Price 0 turns it off.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {field('starterPackInr', 'Price (₹)', { inputMode: 'numeric' })}
            {field('starterPackCredits', 'Credits', { inputMode: 'numeric' })}
          </div>
        </div>
      </Card>

      <Card title="Refer a friend" className={show('prices')}>
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            Every customer has an invite link (account menu → Invite friends; pictures shared on WhatsApp carry it too). When a
            new customer joins with it within 7 days and verifies their mobile number, both get these credits. A mobile number
            earns this once, ever. 0 turns invites off.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {field('referralCredits', 'Credits for each side', { inputMode: 'numeric' })}
            {field('referralMaxPerPerson', 'Most friends per person', { inputMode: 'numeric' })}
          </div>
        </div>
      </Card>

      <Card title="Google reviews" className={show('growth')}>
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            After a customer&rsquo;s 3rd picture, the app asks once: &ldquo;Enjoying PottuPaarkalaam? Rate us on Google&rdquo;. Paste the
            review link from your Google Business Profile (Google Maps → your business → &ldquo;Ask for reviews&rdquo; → copy link).
            Empty: not asked.
          </p>
          {field('googleReviewUrl', 'Google review link', { placeholder: 'https://g.page/r/…/review' })}
          <div className="grid gap-3 sm:grid-cols-2">
            {field('googleRating', 'Google rating (shown on the welcome page)', { inputMode: 'decimal', placeholder: 'e.g. 4.8' })}
            {field('googleRatingCount', 'Number of Google reviews', { inputMode: 'numeric', placeholder: 'e.g. 37' })}
          </div>
          <p className="text-xs text-stone-500">
            Copy them from your Google Business Profile. Leave empty to hide. Only real numbers: they are shown to customers.
          </p>
        </div>
      </Card>

      <Card title="Mobile number sign-in (MSG91)" className={show('signin')}>
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            Adds &ldquo;Sign in with mobile number&rdquo; to the sign-in screen, using your MSG91 OTP widget (MSG91 → OTP →
            Widgets): MSG91 sends and checks the code. The same widget verifies the numbers of Google and email accounts.
          </p>
          <Notice tone={phoneLogin.widgetId && phoneLogin.tokenAuth && phoneLogin.authKeySet ? 'success' : 'info'}>
            {phoneLogin.widgetId && phoneLogin.tokenAuth && phoneLogin.authKeySet
              ? 'On: customers can sign in with their mobile number.'
              : 'Off: fill in all three to turn it on. Clear the Widget ID to turn it off.'}
          </Notice>
          <div className="grid gap-3 sm:grid-cols-2">
            {field('msg91WidgetId', 'Widget ID', { autoComplete: 'off', autoCapitalize: 'none', spellCheck: 'false', placeholder: 'e.g. 34686b716a33363035353831' })}
            {field('msg91TokenAuth', 'Widget token (tokenAuth)', { autoComplete: 'off', autoCapitalize: 'none', spellCheck: 'false' })}
            {field('msg91AuthKey', `Auth key${phoneLogin.authKeySet ? ' (saved; type a new one to replace it)' : ''}`, {
              type: 'password', autoComplete: 'new-password', placeholder: phoneLogin.authKeySet ? '••••••••' : 'From MSG91 → Authkey',
            })}
          </div>
          <p className="text-xs text-stone-500">
            Copy the Widget ID and token from MSG91 → OTP Widget/SDK → Widgets → your widget → <b>Client Side Integration</b>:
            the values in quotes after <code>widgetId:</code> and <code>tokenAuth:</code>. The Auth key is under MSG91 → Authkey.
          </p>
          {form.msg91WidgetId.trim() && !looksLikeWidgetId(form.msg91WidgetId) && (
            <Notice tone="warning">
              That looks like the widget&rsquo;s name. The Widget ID is a long code (letters and numbers, no spaces) from
              Client Side Integration; MSG91 answers &ldquo;Widget not found&rdquo; to a name.
            </Notice>
          )}
          <p className="rounded-xl bg-stone-50 p-3 text-sm text-stone-700">
            <b>Free credits only for a verified mobile number.</b> Anyone can sign in with Google or email and use paid
            credits, but the monthly free credits need a number verified here with an SMS code, and one number can belong
            to one account only, so the free credits go to one number a month.
          </p>
          {!(phoneLogin.widgetId && phoneLogin.tokenAuth && phoneLogin.authKeySet) && (
            <Notice tone="warning">
              Until the three boxes above are saved, nobody can verify a mobile number, so nobody gets free credits.
            </Notice>
          )}
        </div>
      </Card>

      <TelegramAlerts hidden={section !== 'payments'} status={overview.telegram} tokenField={field('telegramBotToken', `Bot token${overview.telegram.tokenSet ? ' (saved; paste a new one to change the bot)' : ''}`, {
        type: 'password', autoComplete: 'off', placeholder: overview.telegram.tokenSet ? '••••••••' : '123456789:AAH...',
      })} onChanged={onSaved} />

      <Card title="AI prices (for the cost reports)" className={show('ai')}>
        <p className="mb-3 text-sm text-stone-500">
          From openai.com/api/pricing for the image model in use (US dollars per 1 million tokens). Every report is
          recalculated from the tokens OpenAI reported when you change these.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {field('textInputUsdPerMillion', 'Text input ($ per 1M tokens)', { inputMode: 'decimal' })}
          {field('imageInputUsdPerMillion', 'Image input ($ per 1M tokens)', { inputMode: 'decimal' })}
          {field('outputUsdPerMillion', 'Image output ($ per 1M tokens)', { inputMode: 'decimal' })}
          {field('usdToInr', 'Rupees per US dollar', { inputMode: 'decimal' })}
        </div>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-stone-200 bg-ivory/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
        <Button type="submit" busy={busy} className="w-full sm:w-auto">Save settings</Button>
      </div>
    </form>
  )
}

function PaymentSmsCard({ status }: { status: Overview['paymentSms'] }) {
  const toast = useToast()
  const webhook = typeof window === 'undefined' ? '/api/payments/notify' : `${window.location.origin}/api/payments/notify`
  const state = status.lastAlertAt
    ? { tone: 'success' as const, text: <>Working. Last bank alert read {formatWhen(status.lastAlertAt)}.</> }
    : status.secretSet
      ? { tone: 'info' as const, text: <>Ready on the app&rsquo;s side, but no bank alert has arrived yet. Set up one of the two ways below.</> }
      : { tone: 'warning' as const, text: <>Not set up. Every recharge waits under <b>Payments</b> until you approve it.</> }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast(`${what} copied.`)
    } catch {
      toast('Could not copy: select it and copy it.', 'error')
    }
  }

  const code = 'rounded bg-white px-1 ring-1 ring-stone-200'

  return (
    <Card title="Automatic payment check (optional)">
      <div className="space-y-3 text-sm text-stone-700">
        <p>
          When a customer pays you by UPI, your bank sends you an email (and, for bigger amounts, an SMS). If that alert is
          passed on to the app, it reads the amount and the UPI reference (UTR), and when they match what the customer
          entered, their credits are added at once, without you approving each one.
        </p>
        <Notice tone={state.tone}>{state.text}</Notice>
        <p className="text-stone-500">
          Alerts accepted from: <b className="text-stone-700">{status.senders.length ? status.senders.join(', ') : 'nobody yet: add your bank under “Trusted bank senders” above'}</b>
        </p>

        <details className="rounded-xl bg-stone-50 p-3">
          <summary className="cursor-pointer font-bold">Way 1 (recommended): bank alert emails, through Gmail</summary>
          <p className="mt-2 text-stone-600">
            Works for every amount (many banks send no SMS for small UPI credits; HDFC, for example, only from ₹500) and
            needs no phone. A small script in the Gmail account that gets your bank&rsquo;s alerts passes them on every minute.
          </p>
          <ol className="mt-2 list-decimal space-y-2 pl-5">
            <li>Make sure your bank emails you for every UPI credit (bank app or net banking → alerts), to a Gmail address.</li>
            <li>Signed in to that Gmail, open <b>script.google.com</b> → <b>New project</b>, delete what is there, and paste this script:
              <Button type="button" variant="secondary" onClick={() => copy(gmailForwarderScript(webhook), 'Script')} className="ml-2 min-h-9 text-xs">Copy script</Button>
            </li>
            <li>In the script, change <code className={code}>BANK_EMAIL</code> to the address your bank&rsquo;s alert emails come from.</li>
            <li><b>Project Settings</b> (gear) → <b>Script properties</b> → add <code className={code}>PP_SECRET</code> = your PAYMENT_WEBHOOK_SECRET (Google Cloud → Secret Manager).</li>
            <li>Press <b>Run</b> once and allow access. Then <b>Triggers</b> (clock) → <b>Add trigger</b> → <i>forwardBankAlerts</i>, Time-driven, Every minute.</li>
          </ol>
        </details>

        <details className="rounded-xl bg-stone-50 p-3">
          <summary className="cursor-pointer font-bold">Way 2: bank SMS, from an Android phone</summary>
          <ol className="mt-2 list-decimal space-y-2 pl-5">
            <li>On the Android phone that receives your bank&rsquo;s SMS, install an SMS-forwarding app (for example <i>SMS to URL Forwarder</i>).</li>
            <li>
              Forward only your bank&rsquo;s SMS, as a POST, to:
              <span className="mt-1 flex items-center gap-2">
                <code className="min-w-0 flex-1 select-all break-all rounded bg-white px-2 py-1 ring-1 ring-stone-200">{webhook}</code>
                <Button type="button" variant="secondary" onClick={() => copy(webhook, 'Address')} className="min-h-9 shrink-0 text-xs">Copy</Button>
              </span>
            </li>
            <li>Add the header <code className={code}>Authorization: Bearer &lt;PAYMENT_WEBHOOK_SECRET&gt;</code>.</li>
            <li>Turn battery optimisation off for that app, so Android doesn&rsquo;t stop it.</li>
          </ol>
        </details>

        <p className="text-stone-500">
          If no alert arrives (or it doesn&rsquo;t match exactly), the recharge simply waits under <b>Payments</b>: check your
          bank app and approve it. Full steps and a test: docs/SETUP.md §6.3.
        </p>
      </div>
    </Card>
  )
}

type SettingsSection = 'payments' | 'prices' | 'growth' | 'signin' | 'email' | 'ai'

const SETTINGS_TABS: ReadonlyArray<SubTab<SettingsSection>> = [
  { id: 'payments', label: 'Payments' },
  { id: 'prices', label: 'Prices & features' },
  { id: 'growth', label: 'Models & shops' },
  { id: 'signin', label: 'Sign-in' },
  { id: 'email', label: 'Email' },
  { id: 'ai', label: 'AI costs' },
]

export default function SettingsTab({ overview, onSaved }: { overview: Overview | null; onSaved: () => void }) {
  const [section, setSection] = useSubTab('pp-admin-settings-tab', SETTINGS_TABS)
  if (!overview) return <div className="flex justify-center py-16 text-brand-600"><Spinner className="h-8 w-8" /></div>
  return (
    <div className="space-y-4">
      <SubTabs tabs={SETTINGS_TABS} active={section} onChange={setSection} label="Settings sections" />
      <SettingsForm key={JSON.stringify(overview.settings) + JSON.stringify(overview.aiRates) + JSON.stringify(overview.phoneLogin)} overview={overview} onSaved={onSaved} section={section} />
      {section === 'payments' && <PaymentSmsCard status={overview.paymentSms} />}
      {section === 'email' && <EmailCard status={overview.email} onChanged={onSaved} />}
      {section === 'prices' && <PlansCard />}
      {section === 'growth' && <><SampleModelsCard /><GalleryCard /><ShopsCard /></>}
    </div>
  )
}

// Telegram alerts when a recharge needs checking (lib/server/telegram.ts).
// The token is saved with the form; Connect, Test and Turn off act at once.
function TelegramAlerts({ status, tokenField, onChanged, hidden }: {
  hidden: boolean
  status: Overview['telegram']
  tokenField: React.ReactNode
  onChanged: () => void
}) {
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  // A one-time code the admin sends to the bot, so only their chat is connected.
  const [code] = useState(() => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)))

  async function act(action: 'connect' | 'test' | 'disconnect') {
    setBusy(action)
    try {
      await api('/api/admin/telegram', { method: 'POST', json: { action, code, adminUrl: `${window.location.origin}/admin` } })
      toast(action === 'connect' ? 'Connected: check Telegram for the confirmation.' : action === 'test' ? 'Test alert sent.' : 'Telegram alerts turned off.')
      onChanged()
    } catch (actionError) {
      toast(errorMessage(actionError), 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card title="Recharge alerts on Telegram" className={hidden ? 'hidden' : ''}>
      <div className="space-y-3 text-sm text-stone-700">
        <p>
          A Telegram message whenever a recharge is waiting for you to approve, even when /admin is closed. Free. It shows the
          amount and the last 4 digits of the UTR, never the customer&rsquo;s name, email or number.
        </p>
        <Notice tone={status.chatName ? 'success' : 'info'}>
          {status.chatName ? <>On: alerts go to <b>{status.chatName}</b>.</> : status.tokenSet ? 'Bot saved: now connect the chat (step 3).' : 'Off: follow the steps below.'}
        </Notice>
        <ol className="list-decimal space-y-2 pl-5">
          <li>In Telegram, open <b>@BotFather</b>, send <code>/newbot</code>, and give it a name (e.g. <i>PottuPaarkalaam Alerts</i>) and a
            username ending in <i>bot</i>. BotFather replies with a <b>token</b>: paste it below and press <b>Save settings</b>.</li>
          <li>On the phone that should get the alerts, open the new bot in Telegram (BotFather sends its link), press
            <b> Start</b>, and send it this code: <b className="font-mono text-base">{code}</b>. For several people, make a
            Telegram group, add the bot, and send the code in the group.</li>
          <li>Press <b>Connect</b>: the app links the chat that sent the code, and the bot replies &ldquo;Connected&rdquo;.</li>
        </ol>
        <div className="max-w-md">{tokenField}</div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" busy={busy === 'connect'} disabled={!status.tokenSet || Boolean(busy)} onClick={() => void act('connect')} className="min-h-10 text-sm">Connect</Button>
          <Button type="button" variant="secondary" busy={busy === 'test'} disabled={!status.chatName || Boolean(busy)} onClick={() => void act('test')} className="min-h-10 text-sm">Send a test alert</Button>
          {status.chatName && <Button type="button" variant="ghost" busy={busy === 'disconnect'} disabled={Boolean(busy)} onClick={() => void act('disconnect')} className="min-h-10 text-sm">Turn off</Button>}
        </div>
        <p className="text-xs text-stone-500">To send alerts to a different person or group: have them message the bot, then press Connect again.</p>
      </div>
    </Card>
  )
}

// The monthly "your free pictures are back" email (lib/server/email.ts), sent
// with Resend. Saved on its own (not with "Save settings").
function EmailCard({ status, onChanged }: { status: Overview['email']; onChanged: () => void }) {
  const toast = useToast()
  const [apiKey, setApiKey] = useState('')
  const [from, setFrom] = useState(status.from || 'PottuPaarkalaam <hello@inaivuit.com>')
  const [monthly, setMonthly] = useState(status.monthlyEnabled)
  const [busy, setBusy] = useState<'' | 'save' | 'test'>('')

  async function act(action: 'save' | 'test') {
    setBusy(action)
    try {
      await api('/api/admin/email', { method: 'POST', json: action === 'save'
        ? { action, apiKey, from, monthlyEnabled: monthly, appUrl: window.location.origin }
        : { action } })
      toast(action === 'save' ? 'Email settings saved.' : 'Test email sent to your admin email address.')
      if (action === 'save') setApiKey('')
      onChanged()
    } catch (actionError) {
      toast(errorMessage(actionError), 'error')
    } finally {
      setBusy('')
    }
  }

  return (
    <Card title="Monthly email: “your free pictures are back”">
      <div className="space-y-3 text-sm text-stone-700">
        <p>
          On the 1st of each month (from 10 am), one email to customers who signed in with Google or email, have a verified
          mobile number and did not use all of last month&rsquo;s free pictures. At most 95 a day (the free Resend plan
          sends 100 a day): a longer list goes out over the next days. It carries their invite link and a one-click
          &ldquo;Stop these emails&rdquo; link. Customers can also switch it off in their account menu.
        </p>
        <Notice tone={status.monthlyEnabled ? 'success' : 'info'}>
          {status.monthlyEnabled ? <>On{status.sentThisMonth > 0 ? <>: sent to <b>{status.sentThisMonth}</b> customers this month.</> : '.'}</> : status.keySet ? 'Key saved; the monthly email is off.' : 'Off: follow the steps below.'}
        </Notice>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Make a free account at <b>resend.com</b> (3,000 emails a month free). Under <b>Domains</b>, add <i>inaivuit.com</i> and add the
            DNS records it shows at your domain provider, so emails come from your own address and are not marked as spam.</li>
          <li>Under <b>API Keys</b>, create a key with &ldquo;Sending access&rdquo; and paste it below.</li>
          <li>Press <b>Save</b>, then <b>Send me a test</b>, and check your inbox. Then tick the monthly email on and Save.</li>
        </ol>
        <div className="grid max-w-xl gap-3">
          <label className="block text-sm font-bold text-stone-700">
            Resend API key{status.keySet ? ' (saved; paste a new one to change it)' : ''}
            <input value={apiKey} onChange={event => setApiKey(event.target.value)} type="password" autoComplete="off" placeholder="re_…"
              className="mt-1 min-h-11 w-full rounded-xl border border-stone-300 px-3 font-normal" />
          </label>
          <label className="block text-sm font-bold text-stone-700">
            From (an address on the domain you verified in Resend)
            <input value={from} onChange={event => setFrom(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-stone-300 px-3 font-normal" />
          </label>
          <label className="flex items-start gap-3 rounded-xl bg-stone-50 p-3">
            <input type="checkbox" checked={monthly} onChange={event => setMonthly(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            <span><b>Send the monthly email</b></span>
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" busy={busy === 'save'} disabled={busy !== ''} onClick={() => void act('save')} className="min-h-10 text-sm">Save</Button>
          <Button type="button" variant="secondary" busy={busy === 'test'} disabled={busy !== '' || !status.keySet} onClick={() => void act('test')} className="min-h-10 text-sm">Send me a test</Button>
        </div>
      </div>
    </Card>
  )
}
