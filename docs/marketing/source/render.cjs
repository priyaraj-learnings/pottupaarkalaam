const { chromium } = require('playwright')
const path = require('path')
;(async () => {
  const b = await chromium.launch()
  const sizes = { square: [1080, 1080], story: [1080, 1920], wide: [1200, 628] }
  for (const lang of ['en', 'ta']) for (const [fmt, [w, h]] of Object.entries(sizes)) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
    await p.goto('file://' + path.resolve('ad.html') + `?lang=${lang}&fmt=${fmt}`)
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400)
    const over = await p.evaluate(() => { const a = document.querySelector('.ad'); return [...a.querySelectorAll('*')].some(e => { const r = e.getBoundingClientRect(); return r.right > a.clientWidth + 1 || r.bottom > a.clientHeight + 1 }) })
    await p.screenshot({ path: `pottupaarkalaam-ad-${fmt}-${lang}.png`, clip: { x: 0, y: 0, width: w, height: h } })
    console.log(fmt, lang, over ? 'OVERFLOW' : 'fits')
    await p.close()
  }
  await b.close()
})()
