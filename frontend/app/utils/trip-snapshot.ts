/**
 * ADDED: draws the trip "snapshot": a shareable picture of the trip's dates on a calendar, for a dog sitter,
 * parents or anyone who just needs to know which days you're away.
 *
 * It paints straight onto a <canvas> (no extra library), using the same colors and fonts as the site's
 * royal calendar. Dates are "YYYY-MM-DD" strings and all math is UTC, like the rest of the app,
 * so a day never shifts because of the viewer's time zone.
 */

export type SnapshotTrip = { title: string, destination: string, startDate: string, endDate: string }

// the theme colors from app.css (a canvas can't use Tailwind classes, so they are repeated here)
const NAVY = '#031136'
const BAY = '#434A90'
const GOLD = '#D4AF37'
const IVORY = '#FCF8F3'

const DAY_MS = 24 * 60 * 60 * 1000
const WIDTH = 1080
const PAD = 72
const CELL_W = (WIDTH - PAD * 2) / 7
const CELL_H = 84
const MAX_MONTHS = 4 // a very long trip would make a picture nobody can read, so we stop here and say so

const toMs = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)))
const toDate = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const longDate = (date: string, withYear: boolean) => new Date(toMs(date)).toLocaleDateString('en-US', {timeZone: 'UTC', month: 'long', day: 'numeric', ...(withYear ? {year: 'numeric'} : {})})
const monthName = (month: string) => new Date(toMs(`${month}-01`)).toLocaleDateString('en-US', {timeZone: 'UTC', month: 'long', year: 'numeric'})

/** every "YYYY-MM" the trip touches, first to last */
function tripMonths(start: string, end: string): string[] {
    const months: string[] = []
    let year = Number(start.slice(0, 4))
    let month = Number(start.slice(5, 7))
    const last = end.slice(0, 7)
    while (true) {
        const key = `${year}-${String(month).padStart(2, '0')}`
        months.push(key)
        if (key >= last) break
        month += 1
        if (month > 12) { month = 1; year += 1 }
    }
    return months
}

/** whole weeks (Sunday first) covering the month, with null for the days that belong to the next or previous month */
function monthWeeks(month: string): (string | null)[][] {
    const first = toMs(`${month}-01`)
    const daysInMonth = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate()
    const leading = new Date(first).getUTCDay()
    const weeks = Math.ceil((leading + daysInMonth) / 7)
    return Array.from({length: weeks}, (_, week) =>
        Array.from({length: 7}, (_, day) => {
            const date = toDate(first + (week * 7 + day - leading) * DAY_MS)
            return date.slice(0, 7) === month ? date : null
        }))
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, left: number, right: number) {
    ctx.beginPath()
    ctx.moveTo(x + left, y)
    ctx.lineTo(x + w - right, y)
    ctx.arcTo(x + w, y, x + w, y + right, right)
    ctx.lineTo(x + w, y + h - right)
    ctx.arcTo(x + w, y + h, x + w - right, y + h, right)
    ctx.lineTo(x + left, y + h)
    ctx.arcTo(x, y + h, x, y + h - left, left)
    ctx.lineTo(x, y + left)
    ctx.arcTo(x, y, x + left, y, left)
    ctx.closePath()
}

/** the site's fonts are loaded by the page, but a canvas won't wait for them: ask for them first */
async function loadFonts() {
    try {
        await Promise.all([
            document.fonts.load('italic 600 56px "Playfair Display"'),
            document.fonts.load('700 28px "Jost"'),
            document.fonts.load('400 28px "Jost"'),
        ])
    } catch {
        // if a font can't load, the browser's fallback serif/sans is used: still readable
    }
}

/** Draws the snapshot and returns it as a JPEG. */
export async function makeTripSnapshot(trip: SnapshotTrip): Promise<Blob> {
    await loadFonts()

    const allMonths = tripMonths(trip.startDate, trip.endDate)
    const months = allMonths.slice(0, MAX_MONTHS)
    const days = Math.round((toMs(trip.endDate) - toMs(trip.startDate)) / DAY_MS) + 1
    const sameYear = trip.startDate.slice(0, 4) === trip.endDate.slice(0, 4)

    // work out the height first, so the picture fits the trip exactly
    const HEADER_H = 330
    const MONTH_HEAD_H = 130
    const FOOTER_H = 170
    const blocks = months.map((month) => MONTH_HEAD_H + monthWeeks(month).length * CELL_H + 30)
    const truncatedNote = allMonths.length > months.length ? 50 : 0
    const height = HEADER_H + blocks.reduce((sum, h) => sum + h, 0) + truncatedNote + FOOTER_H

    const canvas = document.createElement('canvas')
    canvas.width = WIDTH
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas not supported')

    // the card: ivory with a navy frame and a thin gold line inside it
    ctx.fillStyle = IVORY
    ctx.fillRect(0, 0, WIDTH, height)
    ctx.strokeStyle = NAVY
    ctx.lineWidth = 6
    ctx.strokeRect(20, 20, WIDTH - 40, height - 40)
    ctx.strokeStyle = GOLD
    ctx.lineWidth = 2
    ctx.strokeRect(36, 36, WIDTH - 72, height - 72)

    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    const cx = WIDTH / 2

    // header: who/where/when
    ctx.fillStyle = BAY
    ctx.font = '700 26px Jost, sans-serif'
    ctx.letterSpacing = '6px'
    ctx.fillText('A TRIP IS COMING', cx, 120)
    ctx.letterSpacing = '0px'

    ctx.fillStyle = NAVY
    ctx.font = 'italic 600 64px "Playfair Display", Georgia, serif'
    fitText(ctx, trip.title, cx, 200, WIDTH - PAD * 2, 64, 'italic 600', '"Playfair Display", Georgia, serif')

    ctx.fillStyle = BAY
    ctx.font = '700 34px Jost, sans-serif'
    fitText(ctx, `📍 ${trip.destination}`, cx, 256, WIDTH - PAD * 2, 34, '700', 'Jost, sans-serif')

    ctx.fillStyle = NAVY
    ctx.font = '400 32px Jost, sans-serif'
    const range = trip.startDate === trip.endDate
        ? longDate(trip.startDate, true)
        : `${longDate(trip.startDate, !sameYear)} – ${longDate(trip.endDate, true)}`
    ctx.fillText(range, cx, 308)

    // the months
    let top = HEADER_H
    months.forEach((month, index) => {
        ctx.strokeStyle = GOLD
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(PAD, top)
        ctx.lineTo(WIDTH - PAD, top)
        ctx.stroke()

        ctx.fillStyle = NAVY
        ctx.font = 'italic 600 44px "Playfair Display", Georgia, serif'
        ctx.textAlign = 'center'
        ctx.fillText(monthName(month), cx, top + 62)

        ctx.fillStyle = BAY
        ctx.font = '700 22px Jost, sans-serif'
        'SMTWTFS'.split('').forEach((letter, day) => ctx.fillText(letter, PAD + CELL_W * day + CELL_W / 2, top + 108))

        const gridTop = top + MONTH_HEAD_H
        monthWeeks(month).forEach((week, row) => {
            week.forEach((date, day) => {
                if (date === null) return
                const x = PAD + CELL_W * day
                const y = gridTop + row * CELL_H
                const away = date >= trip.startDate && date <= trip.endDate

                if (away) {
                    // the gold band is rounded only at the trip's first and last day and at the week's edges
                    const roundLeft = date === trip.startDate || day === 0 || monthWeeks(month)[row][day - 1] === null
                    const roundRight = date === trip.endDate || day === 6 || monthWeeks(month)[row][day + 1] === null
                    ctx.fillStyle = GOLD
                    roundedRect(ctx, x, y + 6, CELL_W, CELL_H - 12, roundLeft ? 33 : 0, roundRight ? 33 : 0)
                    ctx.fill()
                }
                ctx.fillStyle = NAVY
                ctx.font = `${away ? 700 : 400} 34px Jost, sans-serif`
                ctx.textAlign = 'center'
                ctx.fillText(String(Number(date.slice(8, 10))), x + CELL_W / 2, y + CELL_H / 2 + 12)
            })
        })
        top += blocks[index]
    })

    if (truncatedNote > 0) {
        ctx.fillStyle = BAY
        ctx.font = 'italic 400 26px Jost, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(`…and the trip continues until ${longDate(trip.endDate, true)}`, cx, top + 20)
        top += truncatedNote
    }

    // footer: legend and signature
    ctx.strokeStyle = GOLD
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(PAD, top)
    ctx.lineTo(WIDTH - PAD, top)
    ctx.stroke()

    // CHANGED: the trip length sits inline with the legend ("Away on this trip · 4-day trip"), centered by measuring the text
    const legendText = `Away on this trip  ·  ${days}-day trip`
    ctx.font = '400 28px Jost, sans-serif'
    const legendStart = cx - (60 + 16 + ctx.measureText(legendText).width) / 2
    ctx.fillStyle = GOLD
    roundedRect(ctx, legendStart, top + 34, 60, 28, 14, 14)
    ctx.fill()
    ctx.fillStyle = NAVY
    ctx.textAlign = 'left'
    ctx.fillText(legendText, legendStart + 76, top + 57)

    ctx.textAlign = 'center'
    ctx.fillStyle = BAY
    ctx.font = 'italic 600 30px "Playfair Display", Georgia, serif'
    // CHANGED: the website is part of the signature
    ctx.fillText('Made with TripsQueen  ·  www.tripsqueen.com', cx, top + 118)

    return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('could not make the picture')), 'image/jpeg', 0.92))
}

/** draws centered text, shrinking the font until it fits the width, so a long title never leaves the card */
function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, startSize: number, weight: string, family: string) {
    let size = startSize
    ctx.font = `${weight} ${size}px ${family}`
    while (ctx.measureText(text).width > maxWidth && size > 20) {
        size -= 2
        ctx.font = `${weight} ${size}px ${family}`
    }
    ctx.textAlign = 'center'
    ctx.fillText(text, x, y)
}
