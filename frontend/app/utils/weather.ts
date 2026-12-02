import {locateDestination} from "~/utils/locate-destination";
import type {WeatherIconName} from "~/components/weather-icons";

/**
 * Weather for a trip's dates, from Open-Meteo (free, no API key, works from the browser).
 *
 * - Trip starts within the next 16 days: the real forecast (Open-Meteo forecasts 16 days ahead).
 * - Trip is further out: what the weather was on the same dates LAST year, as a guide
 *   (Open-Meteo's historical archive), clearly labeled so nobody mistakes it for a forecast.
 * - Trip is over: nothing.
 *
 * The destination is placed on the map with locate-destination.ts (the same lookup as "Know before you go").
 */

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive'
const FORECAST_DAYS = 16
// a long trip would make a very wide row; show its first week
const MAX_DAYS_SHOWN = 7
const ONE_DAY_MS = 24 * 60 * 60 * 1000

export type WeatherDay = {
    date: string,          // "2027-03-12"
    high: number,          // °F
    low: number,           // °F
    icon: WeatherIconName, // CHANGED: the drawn TripsQueen icon (was a system emoji, which looked different on every device)
    summary: string,       // "Partly cloudy"
}

export type TripWeather = {
    kind: 'forecast' | 'last-year',
    days: WeatherDay[],
}

/** The weather, or why there's none: the trip is over, the place can't be found, or a service is down. */
export type WeatherResult =
    | { status: 'ok', weather: TripWeather }
    | { status: 'over' }
    | { status: 'not-found' }
    | { status: 'unavailable' }

/** "2027-03-12" for a date, in UTC (trip dates are stored as midnight UTC). */
function isoDate(date: Date): string {
    return date.toISOString().slice(0, 10)
}

function addDays(date: Date, days: number): Date {
    return new Date(date.getTime() + days * ONE_DAY_MS)
}

function sameDayLastYear(date: Date): Date {
    const copy = new Date(date)
    copy.setUTCFullYear(copy.getUTCFullYear() - 1)
    return copy
}

// WMO weather codes, as Open-Meteo reports them, grouped into a few plain words and an icon
function describe(code: number): { icon: WeatherIconName, summary: string } {
    if (code === 0) return {icon: 'sunny', summary: 'Sunny'}
    if (code <= 2) return {icon: 'partly-cloudy', summary: 'Partly cloudy'}
    if (code === 3) return {icon: 'cloudy', summary: 'Cloudy'}
    if (code === 45 || code === 48) return {icon: 'fog', summary: 'Fog'}
    if (code >= 51 && code <= 57) return {icon: 'rain', summary: 'Drizzle'}
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return {icon: 'rain', summary: 'Rain'}
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return {icon: 'snow', summary: 'Snow'}
    if (code >= 95) return {icon: 'thunderstorm', summary: 'Storms'}
    return {icon: 'cloudy', summary: 'Mixed'}
}

/** The weather for a trip, or why there's none to show. Never throws. */
export async function findTripWeather(destination: string | null, startDate: Date, endDate: Date, today: Date = new Date()): Promise<WeatherResult> {
    try {
        const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
        if (endDate < todayUtc) return {status: 'over'}

        const located = await locateDestination(destination)
        if (located.status !== 'found') return located
        const center = located.destination

        // the days to show: from the first day still ahead (or today, mid-trip), at most a week
        const firstDay = startDate > todayUtc ? startDate : todayUtc
        const lastDay = new Date(Math.min(endDate.getTime(), addDays(firstDay, MAX_DAYS_SHOWN - 1).getTime()))
        const lastForecastDay = addDays(todayUtc, FORECAST_DAYS - 1)
        const kind: TripWeather['kind'] = lastDay <= lastForecastDay ? 'forecast' : 'last-year'

        const query = new URLSearchParams({
            latitude: String(center.lat),
            longitude: String(center.lng),
            daily: 'weather_code,temperature_2m_max,temperature_2m_min',
            temperature_unit: 'fahrenheit',
            timezone: 'auto',
            start_date: isoDate(kind === 'forecast' ? firstDay : sameDayLastYear(firstDay)),
            end_date: isoDate(kind === 'forecast' ? lastDay : sameDayLastYear(lastDay)),
        })
        const response = await fetch(`${kind === 'forecast' ? FORECAST_URL : ARCHIVE_URL}?${query}`, {signal: AbortSignal.timeout(10_000)})
        if (!response.ok) return {status: 'unavailable'}
        const body = await response.json()

        const daily = body?.daily
        if (!daily || !Array.isArray(daily.time)) return {status: 'unavailable'}
        const days: WeatherDay[] = daily.time.map((_: string, i: number) => {
            const high = daily.temperature_2m_max?.[i]
            const low = daily.temperature_2m_min?.[i]
            const code = daily.weather_code?.[i]
            if (typeof high !== 'number' || typeof low !== 'number' || typeof code !== 'number') return null
            return {
                // last year's numbers are shown on THIS year's dates
                date: isoDate(addDays(firstDay, i)),
                high: Math.round(high),
                low: Math.round(low),
                ...describe(code),
            }
        }).filter((day: WeatherDay | null): day is WeatherDay => day !== null)

        return days.length > 0 ? {status: 'ok', weather: {kind, days}} : {status: 'unavailable'}
    } catch {
        return {status: 'unavailable'}
    }
}
