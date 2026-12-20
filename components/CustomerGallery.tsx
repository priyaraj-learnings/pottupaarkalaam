'use client'

import { useEffect, useState } from 'react'

import { useT } from '@/lib/client/language'

// The welcome page's social proof: pictures customers agreed to share (each
// already carries its AI-generated label) and the Google rating.

type Gallery = {
  pictures: Array<{ id: string; url: string }>
  rating: { rating: number; count: number } | null
  reviewUrl: string | null
}

export default function CustomerGallery() {
  const t = useT()
  const [gallery, setGallery] = useState<Gallery | null>(null)

  useEffect(() => {
    let live = true
    // Public: no sign-in token needed.
    fetch('/api/gallery')
      .then(response => (response.ok ? response.json() as Promise<Gallery> : null))
      .then(result => { if (live && result) setGallery(result) })
      .catch(() => undefined)
    return () => { live = false }
  }, [])

  if (!gallery) return null
  const pictures = gallery.pictures ?? []
  const rating = gallery.rating
  if (pictures.length === 0 && !rating) return null

  const stars = rating && (
    <>
      <span className="text-marigold-500" aria-hidden="true">★</span>{' '}
      {t(`${rating.rating.toFixed(1)} on Google (${rating.count.toLocaleString('en-IN')} reviews)`, `Google-இல் ${rating.rating.toFixed(1)} (${rating.count.toLocaleString('en-IN')} மதிப்புரைகள்)`)}
    </>
  )

  return (
    <section className="mb-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70" aria-label={t('Real pictures by our customers', 'எங்கள் வாடிக்கையாளர்களின் உண்மையான படங்கள்')}>
      {pictures.length > 0 && (
        <>
          <h2 className="text-base font-extrabold text-stone-900">{t('Real pictures by our customers', 'எங்கள் வாடிக்கையாளர்களின் உண்மையான படங்கள்')}</h2>
          <ul className="-mx-4 mt-2 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1">
            {pictures.map(picture => (
              <li key={picture.id} className="shrink-0 snap-start">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={picture.url} alt={t('A customer’s AI-made try-on picture', 'ஒரு வாடிக்கையாளரின் AI உருவாக்கிய படம்')} loading="lazy"
                  className="h-48 w-32 rounded-2xl bg-stone-100 object-cover ring-1 ring-stone-200" />
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-stone-500">{t('Shared with the customer’s permission', 'வாடிக்கையாளரின் அனுமதியுடன் பகிரப்பட்டது')}</p>
        </>
      )}
      {rating && (
        <p className={`text-sm font-bold text-stone-800 ${pictures.length > 0 ? 'mt-3 border-t border-stone-100 pt-3' : ''}`}>
          {gallery.reviewUrl
            ? <a href={gallery.reviewUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-stone-300 underline-offset-2">{stars}</a>
            : stars}
        </p>
      )}
    </section>
  )
}
