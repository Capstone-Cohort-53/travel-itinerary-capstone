/**
 * Builds an .ics calendar file (iCalendar, RFC 5545) for a trip, by hand: no API or package.
 * Google Calendar, Apple Calendar and Outlook all open it.
 *
 * What goes in:
 * - the trip itself, as one all-day event across its dates
 * - every activity that has a start time, as its own event
 *   (activities with no start time yet are left out; they can't be put on a calendar)
 *
 * Times: activities are saved as the clock time AT THE DESTINATION (marked UTC in the database),
 * so they're written as "floating" times, with no time zone. A calendar then shows 9:00 AM as
 * 9:00 AM, which is what the organizer typed, instead of shifting it into the reader's zone.
 */

type IcsTrip = {
    id: string,
    title: string,
    description: string | null,
    destination: string | null,
    startDate: Date | string,
    endDate: Date | string,
}

type IcsActivity = {
    id: string,
    name: string,
    description: string | null,
    notes: string | null,
    location: string | null,
    address: string | null,
    cost: number,
    startDatetime: Date | string | null,
    endDatetime: Date | string | null,
}

const ONE_HOUR_MS = 60 * 60 * 1000
const ONE_DAY_MS = 24 * ONE_HOUR_MS

const pad = (value: number): string => String(value).padStart(2, '0')

/** 20270312, from a date's UTC parts (trip dates are stored as midnight UTC). */
function icsDate(date: Date): string {
    return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`
}

/** 20270312T090000, a floating local time, from the UTC parts (see the note at the top). */
function icsFloatingDateTime(date: Date): string {
    return `${icsDate(date)}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}00`
}

/** 20261129T230500Z, a real UTC moment: when the file was made. */
function icsUtcStamp(date: Date): string {
    return `${icsFloatingDateTime(date)}Z`
}

/** Text values must escape backslashes, semicolons, commas and line breaks. */
function escapeText(value: string): string {
    return value
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n')
}

/**
 * Lines longer than 75 bytes have to be folded: broken, with the next part starting with a space.
 * Counted in bytes (UTF-8), so accented names and emoji don't push a line over the limit.
 */
function fold(line: string): string {
    const encoder = new TextEncoder()
    const parts: string[] = []
    let current = ''
    for (const character of line) {
        // the first line can hold 75 bytes; continuation lines start with a space, so 74
        const limit = parts.length === 0 ? 75 : 74
        if (encoder.encode(current + character).length > limit) {
            parts.push(current)
            current = character
        } else {
            current += character
        }
    }
    parts.push(current)
    return parts.join('\r\n ')
}

/** The .ics file for a trip, as text. `tripUrl` is where the trip lives on the site, added to each event. */
export function buildTripCalendar(trip: IcsTrip, activities: IcsActivity[], tripUrl: string, now: Date = new Date()): string {
    const stamp = icsUtcStamp(now)
    const lines: string[] = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//TripsQueen//Trip Itinerary//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        // the name some calendar apps show for the imported events
        `X-WR-CALNAME:${escapeText(`${trip.title} (TripsQueen)`)}`,
    ]

    // the whole trip, all day. An all-day DTEND is the day AFTER the last day.
    const start = new Date(trip.startDate)
    const end = new Date(trip.endDate)
    lines.push(
        'BEGIN:VEVENT',
        `UID:trip-${trip.id}@tripsqueen.com`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${icsDate(start)}`,
        `DTEND;VALUE=DATE:${icsDate(new Date(end.getTime() + ONE_DAY_MS))}`,
        `SUMMARY:${escapeText(`👑 ${trip.title}`)}`,
        ...(trip.destination ? [`LOCATION:${escapeText(trip.destination)}`] : []),
        `DESCRIPTION:${escapeText([trip.description, `Planned on TripsQueen: ${tripUrl}`].filter(Boolean).join('\n\n'))}`,
        `URL:${tripUrl}`,
        'TRANSP:TRANSPARENT', // the trip shows on the calendar without marking the whole week as "busy"
        'END:VEVENT',
    )

    for (const activity of activities) {
        if (activity.startDatetime === null) continue
        const activityStart = new Date(activity.startDatetime)
        // no end time: an hour, so it shows as a block instead of a zero-length event
        const activityEnd = activity.endDatetime === null
            ? new Date(activityStart.getTime() + ONE_HOUR_MS)
            : new Date(activity.endDatetime)
        const place = [activity.location, activity.address].filter(Boolean).join(', ')
        const details = [
            activity.description,
            activity.notes ? `Note: ${activity.notes}` : null,
            activity.cost > 0 ? `Cost: $${activity.cost.toFixed(2)} per person` : null,
            `Part of ${trip.title} on TripsQueen: ${tripUrl}`,
        ].filter(Boolean).join('\n\n')

        lines.push(
            'BEGIN:VEVENT',
            `UID:activity-${activity.id}@tripsqueen.com`,
            `DTSTAMP:${stamp}`,
            `DTSTART:${icsFloatingDateTime(activityStart)}`,
            `DTEND:${icsFloatingDateTime(activityEnd)}`,
            `SUMMARY:${escapeText(activity.name)}`,
            ...(place ? [`LOCATION:${escapeText(place)}`] : []),
            `DESCRIPTION:${escapeText(details)}`,
            `URL:${tripUrl}`,
            'END:VEVENT',
        )
    }

    lines.push('END:VCALENDAR')
    // iCalendar wants CRLF line endings, including after the last line
    return lines.map(fold).join('\r\n') + '\r\n'
}

/** "Spring Escape to Kyoto" → "spring-escape-to-kyoto.ics", safe as a file name. */
export function calendarFileName(title: string): string {
    const slug = title.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
    return `${slug || 'trip'}.ics`
}
