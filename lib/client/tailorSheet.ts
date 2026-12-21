'use client'

// "Send to tailor": one portrait picture with everything the tailor needs: the
// AI picture (its "AI-generated" label stays visible: it is drawn whole, never
// cropped), the fabric photo(s), the garment names, the blouse design, the
// measurements and notes. Made on the phone, like lib/client/collage.ts. All
// words come in already in the customer's language.

import { tr } from '@/lib/client/language'

const WIDTH = 1080
const PAD = 40
const GAP = 20
const BRAND = '#9f1239'
const INK = '#292524'
const MUTED = '#57534e'
const PAPER = '#fdf6f0'

export type TailorSheetInput = {
  title: string
  picture: Blob
  fabrics: Array<{ blob: Blob; label: string }>
  // Label and value rows: the garments, the blouse design.
  details: Array<{ label: string; value: string }>
  measurementsTitle: string
  measurements: Array<{ label: string; value: string }>
  notesTitle: string
  notes: string
  footer: string
}

// next/font gives Noto Sans Tamil its own family name (the --font-noto-tamil
// variable); it only covers Tamil letters, so Latin falls through to system-ui.
function fontFamily() {
  let tamil = ''
  try {
    tamil = getComputedStyle(document.documentElement).getPropertyValue('--font-noto-tamil').trim()
  } catch {
    // No styles: the fallbacks below.
  }
  return `${tamil ? `${tamil}, ` : ''}"Noto Sans Tamil", system-ui, sans-serif`
}

async function fontsReady(family: string) {
  try {
    await Promise.all([document.fonts.load(`400 32px ${family}`, 'தமிழ்'), document.fonts.load(`700 32px ${family}`, 'தமிழ்')])
  } catch {
    // Drawn with whatever font the phone has.
  }
}

// Lines that fit the width: by words, and inside a very long word by letters.
function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word
      if (context.measureText(candidate).width <= width) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      line = ''
      let piece = ''
      for (const letter of Array.from(word)) {
        if (context.measureText(piece + letter).width > width && piece) {
          lines.push(piece)
          piece = ''
        }
        piece += letter
      }
      line = piece
    }
    lines.push(line)
  }
  return lines
}

function drawContained(context: CanvasRenderingContext2D, image: ImageBitmap, x: number, y: number, width: number, height: number) {
  context.save()
  context.fillStyle = '#ffffff'
  context.beginPath()
  context.roundRect(x, y, width, height, 20)
  context.fill()
  context.clip()
  const scale = Math.min(width / image.width, height / image.height)
  const drawWidth = image.width * scale
  const drawHeight = image.height * scale
  context.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight)
  context.restore()
}

export async function makeTailorSheet(input: TailorSheetInput): Promise<Blob> {
  const family = fontFamily()
  await fontsReady(family)
  const picture = await createImageBitmap(input.picture)
  const fabrics = await Promise.all(input.fabrics.slice(0, 3).map(async fabric => ({ image: await createImageBitmap(fabric.blob), label: fabric.label })))

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error(tr('This phone cannot make the picture.', 'இந்த போனில் படத்தைச் செய்ய முடியவில்லை.'))
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`
  const textWidth = WIDTH - PAD * 2

  // Photos: the picture (2:3) on the left, the fabric photos stacked on the right.
  const header = 130
  const pictureWidth = fabrics.length ? 600 : textWidth
  const pictureHeight = Math.round(Math.min(pictureWidth * 1.5, 900))
  const fabricWidth = textWidth - pictureWidth - GAP
  const labelHeight = 44
  const fabricHeight = fabrics.length ? Math.floor((pictureHeight - GAP * (fabrics.length - 1)) / fabrics.length) - labelHeight : 0

  // The text below, measured first for the height.
  context.font = font(400, 34)
  const detailLines = input.details.map(detail => ({ ...detail, lines: wrap(context, detail.value, textWidth - 300) }))
  const measurements = input.measurements.filter(row => row.value.trim())
  const notesLines = input.notes.trim() ? wrap(context, input.notes.trim(), textWidth) : []
  const line = 46
  let textHeight = detailLines.reduce((sum, detail) => sum + detail.lines.length * line, 0) + GAP
  if (measurements.length) textHeight += 60 + Math.ceil(measurements.length / 2) * line + GAP
  if (notesLines.length) textHeight += 60 + notesLines.length * line + GAP
  const footer = 90
  const height = header + pictureHeight + GAP * 2 + textHeight + footer

  canvas.width = WIDTH
  canvas.height = height
  context.fillStyle = PAPER
  context.fillRect(0, 0, WIDTH, height)

  context.fillStyle = BRAND
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.font = font(700, 48)
  context.fillText(input.title, WIDTH / 2, header / 2, textWidth)

  let y = header
  drawContained(context, picture, PAD, y, pictureWidth, pictureHeight)
  picture.close()
  fabrics.forEach((fabric, index) => {
    const x = PAD + pictureWidth + GAP
    const top = y + index * (fabricHeight + labelHeight + GAP)
    drawContained(context, fabric.image, x, top, fabricWidth, fabricHeight)
    fabric.image.close()
    context.fillStyle = INK
    context.font = font(700, 28)
    context.textAlign = 'center'
    context.fillText(fabric.label, x + fabricWidth / 2, top + fabricHeight + labelHeight / 2, fabricWidth)
  })
  y += pictureHeight + GAP * 2

  context.textAlign = 'left'
  context.textBaseline = 'top'
  for (const detail of detailLines) {
    context.fillStyle = MUTED
    context.font = font(700, 30)
    context.fillText(detail.label, PAD, y + 4, 280)
    context.fillStyle = INK
    context.font = font(400, 34)
    detail.lines.forEach((text, index) => context.fillText(text, PAD + 300, y + index * line))
    y += detail.lines.length * line
  }
  y += GAP

  const section = (title: string) => {
    context.fillStyle = BRAND
    context.font = font(700, 36)
    context.fillText(title, PAD, y)
    y += 60
  }

  if (measurements.length) {
    section(input.measurementsTitle)
    const column = (textWidth - GAP) / 2
    measurements.forEach((row, index) => {
      const x = PAD + (index % 2) * (column + GAP)
      const top = y + Math.floor(index / 2) * line
      context.fillStyle = MUTED
      context.font = font(700, 30)
      const label = `${row.label}: `
      const labelWidth = Math.min(context.measureText(label).width, column * 0.6)
      context.fillText(label, x, top + 4, column * 0.6)
      context.fillStyle = INK
      context.font = font(400, 34)
      context.fillText(row.value.trim(), x + labelWidth + 6, top, column - labelWidth - 6)
    })
    y += Math.ceil(measurements.length / 2) * line + GAP
  }

  if (notesLines.length) {
    section(input.notesTitle)
    context.fillStyle = INK
    context.font = font(400, 34)
    notesLines.forEach((text, index) => context.fillText(text, PAD, y + index * line))
    y += notesLines.length * line + GAP
  }

  context.fillStyle = MUTED
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.font = font(600, 28)
  context.fillText(input.footer, WIDTH / 2, height - footer / 2, textWidth)

  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error(tr('This phone cannot make the picture.', 'இந்த போனில் படத்தைச் செய்ய முடியவில்லை.')))), 'image/jpeg', 0.9))
}
