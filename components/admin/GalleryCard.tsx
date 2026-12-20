'use client'

import { useEffect, useState, type ReactNode } from 'react'

import { Button, Card, formatWhen, Spinner, useToast } from '@/components/ui'
import { api, errorMessage } from '@/lib/client/api'

// /admin Settings → Models & shops: customers' pictures offered for the
// welcome page (app/api/admin/gallery).

type GalleryPicture = { id: string; url: string; status: 'PENDING' | 'APPROVED'; createdAt: string; consentAt: string | null }

export function GalleryCard() {
  const toast = useToast()
  const [pictures, setPictures] = useState<GalleryPicture[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    api<{ pictures: GalleryPicture[] }>('/api/admin/gallery').then(result => setPictures(result.pictures)).catch(error => toast(errorMessage(error), 'error'))
  }, [toast])

  async function review(picture: GalleryPicture, action: 'approve' | 'reject', removing = false) {
    if (removing && !window.confirm('Remove this picture from the welcome page?')) return
    setBusy(`${picture.id}:${action}`)
    try {
      const result = await api<{ pictures: GalleryPicture[] }>('/api/admin/gallery', { method: 'POST', json: { id: picture.id, action } })
      setPictures(result.pictures)
      toast(action === 'approve' ? 'Approved: it now shows on the welcome page.' : removing ? 'Removed from the welcome page.' : 'Rejected.')
    } catch (reviewError) {
      toast(errorMessage(reviewError), 'error')
    } finally {
      setBusy(null)
    }
  }

  const pending = pictures?.filter(picture => picture.status === 'PENDING') ?? []
  const approved = pictures?.filter(picture => picture.status === 'APPROVED') ?? []

  const tile = (picture: GalleryPicture, actions: ReactNode) => (
    <figure key={picture.id} className="w-36 text-xs text-stone-600">
      <a href={picture.url} target="_blank" rel="noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picture.url} alt="Customer picture" className="h-48 w-36 rounded-xl object-cover ring-1 ring-stone-200" />
      </a>
      <figcaption className="mt-1 space-y-1">
        <p>Offered {formatWhen(picture.consentAt ?? picture.createdAt)}</p>
        <div className="flex flex-wrap gap-1">{actions}</div>
      </figcaption>
    </figure>
  )

  return (
    <Card title="Customer pictures on the welcome page">
      <div className="space-y-3 text-sm text-stone-700">
        <p>
          Customers offer their own pictures with consent; approved ones appear on the welcome page. A customer can remove
          theirs at any time. Reject anything that shows a child, nudity, a famous person or poor quality.
        </p>
        {pictures === null ? <Spinner className="h-6 w-6 text-brand-600" /> : (
          <>
            <h3 className="font-bold text-stone-900">Waiting for you ({pending.length})</h3>
            {pending.length === 0 ? <p className="text-stone-500">Nothing to check.</p> : (
              <div className="flex flex-wrap gap-3">
                {pending.map(picture => tile(picture, <>
                  <Button type="button" busy={busy === `${picture.id}:approve`} disabled={Boolean(busy)} onClick={() => void review(picture, 'approve')} className="min-h-9 px-3 text-xs">Approve</Button>
                  <Button type="button" variant="danger" busy={busy === `${picture.id}:reject`} disabled={Boolean(busy)} onClick={() => void review(picture, 'reject')} className="min-h-9 px-3 text-xs">Reject</Button>
                </>))}
              </div>
            )}
            <h3 className="font-bold text-stone-900">On the welcome page ({approved.length})</h3>
            {approved.length === 0 ? <p className="text-stone-500">None yet.</p> : (
              <div className="flex flex-wrap gap-3">
                {approved.map(picture => tile(picture, (
                  <Button type="button" variant="danger" busy={busy === `${picture.id}:reject`} disabled={Boolean(busy)} onClick={() => void review(picture, 'reject', true)} className="min-h-9 px-3 text-xs">Remove</Button>
                )))}
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  )
}
