import {locateDestination} from "~/utils/locate-destination";

/**
 * "Destination quick facts" for a trip: the local currency with today's exchange rate,
 * the time difference, and public holidays during the trip. All from free services that
 * need no API key and allow requests from the browser:
 * - Photon (photon.komoot.io), through locate-destination.ts: finds the destination and its country
 * - Open-Meteo: the destination's time zone
 * - Frankfurter (api.frankfurter.dev): today's exchange rate, from the European Central Bank
 * - Nager.Date (date.nager.at): public holidays by country
 *
 * Home is the US, so rates are "1 US dollar = …". Each fact loads on its own: if one service
 * is down, the others still show. Nothing here throws.
 */

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast'
const FRANKFURTER_URL = 'https://api.frankfurter.dev/v1/latest'
const NAGER_URL = 'https://date.nager.at/api/v3/PublicHolidays'
const HOME_CURRENCY = 'USD'

/**
 * Each country's currency (ISO 3166 country code → ISO 4217 currency code).
 * Built in, so there's one less service to depend on. Countries not listed just don't show a currency.
 * Euro countries as of 2026 (Bulgaria joined on Jan 1, 2026).
 */
const EURO = 'AD AT BE BG CY DE EE ES FI FR GF GP GR HR IE IT LT LU LV MC ME MQ MT NL PT RE SI SK SM VA XK YT'
const CURRENCIES: Record<string, string> = {
    ...Object.fromEntries(EURO.split(' ').map((country) => [country, 'EUR'])),
    ...Object.fromEntries(`
        US:USD PR:USD GU:USD VI:USD EC:USD SV:USD PA:USD CA:CAD MX:MXN GB:GBP JP:JPY CN:CNY KR:KRW IN:INR
        AU:AUD NZ:NZD BR:BRL AR:ARS CL:CLP CO:COP PE:PEN CR:CRC DO:DOP JM:JMD BS:BSD BB:BBD TT:TTD GT:GTQ
        HN:HNL NI:NIO BZ:BZD HT:HTG UY:UYU PY:PYG BO:BOB CH:CHF LI:CHF NO:NOK SE:SEK DK:DKK GL:DKK FO:DKK
        IS:ISK PL:PLN CZ:CZK HU:HUF RO:RON RS:RSD BA:BAM MK:MKD AL:ALL MD:MDL UA:UAH GE:GEL AM:AMD AZ:AZN
        TR:TRY IL:ILS JO:JOD LB:LBP EG:EGP MA:MAD TN:TND AE:AED SA:SAR QA:QAR KW:KWD BH:BHD OM:OMR PK:PKR
        BD:BDT LK:LKR NP:NPR MV:MVR TH:THB VN:VND KH:KHR LA:LAK MY:MYR SG:SGD ID:IDR PH:PHP TW:TWD HK:HKD
        MO:MOP MN:MNT KZ:KZT UZ:UZS ZA:ZAR NA:NAD BW:BWP KE:KES TZ:TZS UG:UGX RW:RWF ET:ETB NG:NGN GH:GHS
        SN:XOF CI:XOF CM:XAF MU:MUR SC:SCR MG:MGA FJ:FJD PF:XPF NC:XPF CU:CUP
    `.trim().split(/\s+/).map((pair) => pair.split(':'))),
}

export type Holiday = { date: string, name: string, localName: string }

export type QuickFacts = {
    countryName: string,
    currency: null | {
        code: string,               // "JPY"
        name: string,               // "Japanese yen"
        isHome: boolean,            // the US dollar: no exchange rate needed
        rate: number | null,        // 1 USD = rate; null when Frankfurter doesn't carry it
        rateDate: string | null,    // the day the rate is from, "2026-11-27"
    },
    time: null | {
        timeZone: string,           // "Asia/Tokyo"
        hoursAhead: number,         // destination minus the reader's own clock, e.g. 16 (or -1.5)
    },
    // null when the holidays couldn't be loaded; an empty list means there are none
    holidays: Holiday[] | null,
}

async function getJson(url: string): Promise<any | null> {
    try {
        const response = await fetch(url, {signal: AbortSignal.timeout(10_000)})
        return response.ok ? await response.json() : null
    } catch {
        return null
    }
}

/** Minutes ahead of UTC in a time zone at a moment, e.g. Asia/Tokyo → 540. */
function utcOffsetMinutes(timeZone: string, at: Date): number {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    }).formatToParts(at).map((part) => [part.type, part.value]))
    const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute))
    return Math.round((asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000)
}

async function findTime(lat: number, lng: number): Promise<QuickFacts['time']> {
    const body = await getJson(`${OPEN_METEO_URL}?${new URLSearchParams({latitude: String(lat), longitude: String(lng), timezone: 'auto', daily: 'weather_code', forecast_days: '1'})}`)
    const timeZone = typeof body?.timezone === 'string' ? body.timezone : null
    if (!timeZone || timeZone === 'GMT') return null
    try {
        const now = new Date()
        const mine = Intl.DateTimeFormat().resolvedOptions().timeZone
        return {timeZone, hoursAhead: (utcOffsetMinutes(timeZone, now) - utcOffsetMinutes(mine, now)) / 60}
    } catch {
        return null
    }
}

async function findCurrency(countryCode: string): Promise<QuickFacts['currency']> {
    const code = CURRENCIES[countryCode]
    if (!code) return null
    const name = new Intl.DisplayNames(['en'], {type: 'currency'}).of(code) ?? code
    if (code === HOME_CURRENCY) {
        return {code, name, isHome: true, rate: null, rateDate: null}
    }
    // Frankfurter carries about 30 major currencies; for the rest the rate is left out
    const body = await getJson(`${FRANKFURTER_URL}?${new URLSearchParams({base: HOME_CURRENCY, symbols: code})}`)
    const rate = body?.rates?.[code]
    return {code, name, isHome: false, rate: typeof rate === 'number' ? rate : null, rateDate: typeof body?.date === 'string' ? body.date : null}
}

/** Public holidays that fall on the trip's days (a trip over New Year's asks for both years). */
async function findHolidays(countryCode: string, startDate: Date, endDate: Date): Promise<Holiday[] | null> {
    const first = startDate.toISOString().slice(0, 10)
    const last = endDate.toISOString().slice(0, 10)
    const years = [...new Set([startDate.getUTCFullYear(), endDate.getUTCFullYear()])]
    const lists = await Promise.all(years.map((year) => getJson(`${NAGER_URL}/${year}/${countryCode}`)))
    // a country Nager.Date doesn't cover answers with nothing: show "no info" rather than "no holidays"
    if (lists.some((list) => !Array.isArray(list))) return null

    const seen = new Set<string>()
    return lists.flat()
        // nationwide holidays only: regional ones (a single state's) would be misleading here
        .filter((h: any) => h?.global !== false && h.date >= first && h.date <= last)
        .filter((h: any) => {
            const key = `${h.date}|${h.name}`
            if (seen.has(key)) return false
            seen.add(key)
            return true
        })
        .map((h: any) => ({date: h.date, name: h.name, localName: h.localName}))
}

/** Everything for the card, or why it can't be shown (place not found, or the place search is down). Never throws. */
export type QuickFactsResult =
    | { status: 'ok', facts: QuickFacts }
    | { status: 'not-found' }
    | { status: 'unavailable' }

export async function findQuickFacts(destination: string | null, startDate: Date, endDate: Date): Promise<QuickFactsResult> {
    const located = await locateDestination(destination)
    if (located.status !== 'found') return located
    const {countryCode, lat, lng} = located.destination

    const [currency, time, holidays] = await Promise.all([
        findCurrency(countryCode),
        findTime(lat, lng),
        findHolidays(countryCode, startDate, endDate),
    ])
    let countryName = countryCode
    try {
        countryName = new Intl.DisplayNames(['en'], {type: 'region'}).of(countryCode) ?? countryCode
    } catch { /* keep the code */ }
    return {status: 'ok', facts: {countryName, currency, time, holidays}}
}
