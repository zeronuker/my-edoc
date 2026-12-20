// Phone-fit check: opens the running dev server at several widths and reports anything
// that sticks out past the left/right edge of the screen, or is silently cut off inside a
// box that clips sideways overflow.
//
//   1. npm run dev            (in another terminal; server on :5173)
//   2. npm run check:fit
//
// Env: BASE_URL (default http://localhost:5173), WIDTHS (default 320,360,375,414,600,768),
//      CHROME_PATH (default: Chrome in Program Files).
// Exits 1 if anything is found. Every width gets a throw-away Chrome profile, so it never
// touches your saved settings, folders or documents. Under 600px it presents itself as an
// iPhone (eDoc's phone layout also keys off the user agent).
//
// Screens visited at each width: empty start screen, sidebar, a folder of two test PDFs
// (written to a temp folder and removed again), Manage mode with a file ticked and the star
// palette open, a document open, the phone view-options panel (under 600px), the title bar
// hidden, and Settings.
import puppeteer from 'puppeteer-core'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const BASE = process.env.BASE_URL || 'http://localhost:5173'
const WIDTHS = (process.env.WIDTHS || '320,360,375,414,600,768').split(',').map(Number)
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const SETTLE_MS = 1200 // slide, pop and spring animations plus headroom

// A one-page PDF with a line of text, enough for the viewer to open.
const makePdf = title => {
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    null,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  const stream = `BT /F1 24 Tf 72 700 Td (${title}) Tj ET`
  objs[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  let out = '%PDF-1.4\n'
  const offsets = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return out
}

// Runs inside the page. Lists (1) elements poking past the screen edge, except inside a box
// that scrolls sideways on purpose (the tab strip, the PDF viewer), and (2) boxes that clip
// sideways overflow (overflow-x hidden/clip) while their content is wider than they are.
// Ellipsis text and tiny boxes are ignored.
const findProblems = () => {
  const W = document.documentElement.clientWidth
  const scrolls = e => {
    for (let p = e.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX
      if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth + 1) return true
    }
    return false
  }
  const label = e => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 24)}`
  const bad = []
  for (const e of document.querySelectorAll('body *')) {
    if (e instanceof SVGElement || e.closest('.slide-ghost, .ed-rowmark-clip')) continue // the mini logo is a cropped copy of the banner, cut off on purpose
    const r = e.getBoundingClientRect()
    const cs = getComputedStyle(e)
    if (!r.width || !r.height || cs.visibility === 'hidden' || cs.opacity === '0') continue
    if ((r.right > W + 0.5 || r.left < -0.5) && !scrolls(e)) {
      bad.push(`${label(e)} ${Math.round(r.left)}..${Math.round(r.right)}`)
    } else if (
      (cs.overflowX === 'hidden' || cs.overflowX === 'clip') && cs.textOverflow !== 'ellipsis' &&
      e.clientWidth > 120 && e.scrollWidth > e.clientWidth + 1
    ) {
      bad.push(`${label(e)} clipped ${e.scrollWidth}/${e.clientWidth}`)
    }
  }
  return bad.slice(0, 4)
}

const failures = []
const docsDir = mkdtempSync(path.join(tmpdir(), 'edoc-fit-'))
writeFileSync(path.join(docsDir, 'Alpha.pdf'), makePdf('Alpha'))
writeFileSync(path.join(docsDir, 'Bravo.pdf'), makePdf('Bravo'))

// Clicks the first element matching selector whose text matches the pattern (any if none).
// With leaf set, only an element with no children counts (a tree row, not its wrapper).
const click = (page, selector, text, leaf = false) => page.evaluate((s, t, l) => {
  const el = [...document.querySelectorAll(s)].find(e => (!l || !e.children.length) && (!t || new RegExp(t, 'i').test(e.textContent.trim())))
  el?.click()
  return !!el
}, selector, text ? text.source : '', leaf)

const run = async (browser, width) => {
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  const phone = width < 600
  if (phone) await page.setUserAgent(IPHONE_UA)
  await page.setViewport({ width, height: 800, hasTouch: phone })
  page.on('pageerror', e => failures.push(`${width}px  page error: ${String(e.message).slice(0, 100)}`))

  const check = async label => {
    process.stdout.write(`\r${`${width}px  ${label}`.padEnd(60)}`)
    await sleep(SETTLE_MS)
    const bad = await page.evaluate(findProblems)
    if (bad.length) failures.push(`${width}px  ${label}: ${bad.join(' | ')}`)
  }
  const need = async (what, ok) => { if (!(await ok)) failures.push(`${width}px  could not ${what}`) ; return ok }
  const sidebarOpen = () => page.evaluate(() => innerWidth > 880 || document.querySelector('.sidebar')?.classList.contains('open'))
  const toggleSidebar = () => page.evaluate(() => document.querySelector('.sidebar-pill, .toolbar .sidebar-toggle')?.click())

  try {
    await page.goto(BASE)
    await page.waitForSelector('.topbar')
    await page.waitForFunction(() => !document.querySelector('.cb-splash'), { timeout: 40000 })
    await sleep(600)

    // Close the drawer if it starts open, to see the bare start screen.
    if (width <= 880 && (await sidebarOpen())) { await toggleSidebar(); await sleep(500) }
    await check('start screen')

    if (!(await sidebarOpen())) { await toggleSidebar(); await sleep(500) }
    await check('sidebar, no folders')
    await click(page, '.sidebar-tab', /recents/)
    await check('sidebar, recents tab')
    await click(page, '.sidebar-tab', /folders/)

    // Add the folder of test PDFs through the real Add Folder flow.
    await page.click('.add-fab > button')
    await sleep(400)
    await check('add menu')
    const [chooser] = await Promise.all([
      page.waitForFileChooser({ timeout: 8000 }),
      click(page, '.add-fab-menu button', /folder/),
    ])
    await chooser.accept([docsDir])
    await sleep(2500)
    for (let i = 0; i < 4; i++) { // dialogs that follow the pick: take the primary button
      if (!(await page.evaluate(() => !!document.querySelector('.modal-dialog')))) break
      await check('dialog after adding the folder')
      await page.evaluate(() => {
        const bs = [...document.querySelectorAll('.modal-dialog button')]
        ;(bs.find(b => /^(add|ok|done|continue|show|keep|confirm|yes)/i.test(b.textContent.trim())) || bs[bs.length - 1]).click()
      })
      await sleep(1500)
    }
    await click(page, '.sidebar *', /^edoc-fit/, true)
    await sleep(700)
    if (!(await need('find the test files in the tree', page.evaluate(() => !!document.querySelector('.manage-row'))))) return
    await check('sidebar, folder with files')

    // Manage mode: a file ticked, the star palette open.
    await page.evaluate(() => document.querySelector('.manage-row').click())
    await sleep(900)
    await page.evaluate(() => { const all = document.querySelectorAll('.tree-select-box'); all[all.length - 1]?.click() })
    await sleep(500)
    await check('manage bar')
    if (await click(page, '.mb-btn', /star/)) { await sleep(800); await check('manage bar, star palette') }
    await page.evaluate(() => document.querySelector('.manage-row').click())
    await sleep(900)

    // Open a document.
    const opened = await click(page, '.sidebar *', /^Alpha/, true)
    await sleep(2500)
    if (!(await need('open a test document', opened))) return
    await page.evaluate(() => document.querySelector('.sidebar-backdrop.open')?.click())
    await sleep(600)
    await check('document open')

    if (phone) { // the view-options panel along the bottom
      await page.evaluate(() => document.querySelector('.tools-pill')?.click())
      await check('view-options panel')
      await page.evaluate(() => document.querySelector('.tools-pill')?.click())
      await sleep(600)
    }

    // Title bar hidden (the mini logo sits in the tab bar on phones, the toolbar otherwise).
    if (await page.evaluate(() => !!document.querySelector('.ed-logotap'))) {
      await page.evaluate(() => document.querySelector('.ed-logotap').click())
      await check('title bar hidden')
      await page.evaluate(() => document.querySelector('.ed-rowmark')?.click())
      await sleep(600)
    }

    // Settings: the button is in the title bar, the toolbar row or the phone panel.
    if (phone) { await page.evaluate(() => document.querySelector('.tools-pill')?.click()); await sleep(700) }
    const settings = await page.evaluate(() => {
      const el = [...document.querySelectorAll('button')].find(b => /^settings/i.test(b.getAttribute('aria-label') || b.textContent.trim()) && b.getClientRects().length)
      el?.click()
      return !!el
    })
    if (await need('open Settings', settings)) await check('settings')
  } catch (err) {
    failures.push(`${width}px  stopped: ${String(err.message).slice(0, 120)}`)
  } finally {
    await context.close()
  }
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true })
try {
  for (const w of WIDTHS) await run(browser, w)
} finally {
  await browser.close()
  rmSync(docsDir, { recursive: true, force: true })
}
console.log(`\r${' '.repeat(60)}`)
if (failures.length) {
  console.error(`Sticks out past the screen edge, is cut off, or a step failed:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log(`OK: nothing sticks out at ${WIDTHS.join(', ')} px`)
