const { chromium } = require('playwright')
const path = require('path')
;(async () => {
  const b = await chromium.launch()
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 })
  for (const lang of ['en', 'ta']) for (let n = 1; n <= 5; n += 1) {
    await p.goto('file://' + path.resolve('scene.html') + `?lang=${lang}&scene=${n}`)
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300)
    const over = await p.evaluate(() => { const a = document.querySelector('.scene'); return [...a.querySelectorAll('*')].some(e => { const r = e.getBoundingClientRect(); return r.right > 1081 || r.bottom > 1921 || r.top < -1 }) })
    await p.screenshot({ path: `scene-${lang}-${n}.png` })
    if (over) console.log('OVERFLOW', lang, n)
  }
  await b.close()
  console.log('scenes done')
})()
