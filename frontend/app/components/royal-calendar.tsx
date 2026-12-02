import {useEffect, useState} from "react";
import {Crown, Gem} from "~/components/royal";

/**
 * ADDED: the royal calendar, a small month view to look at while planning
 * (Create/Edit Trip, Add/Edit Activity, Royal Court). It only shows dates: clicking a day does nothing,
 * so it never changes a form.
 *
 * Every date is a "YYYY-MM-DD" string and all math is done in UTC, the same way trip and
 * activity dates are stored, so a day never shifts because of the viewer's time zone.
 */

/** A span of days to color: this trip in gold, other trips in a soft indigo. */
export type CalendarRange = { start: string; end: string; label: string; tone: 'gold' | 'indigo' }

type RoyalCalendarProps = {
    /** the month it opens on, "YYYY-MM". When it changes (e.g. a date is picked), the calendar jumps there */
    startMonth: string;
    ranges?: CalendarRange[];
    /** days that already have activities: date -> how many */
    markedDays?: Record<string, number>;
    /** the date being picked in the form, circled */
    selected?: string;
    /** the small capitals above the month, e.g. "Plan by the calendar" */
    title?: string;
    /** what the legend calls each color (only colors that are used get a legend entry) */
    legend?: { gold?: string; indigo?: string };
    /** ADDED: point out the gold (this trip's) days with no activities yet: a lighter band, the word "free",
     *  and a line listing them above the month. Used where people plan what to do */
    showFreeDays?: boolean;
    /** ADDED (busy days): days the signed-in user is busy on their Google Calendar, "YYYY-MM-DD". Each gets a small navy dot */
    busyDays?: string[];
};

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = [['S', 'Sunday'], ['M', 'Monday'], ['T', 'Tuesday'], ['W', 'Wednesday'], ['T', 'Thursday'], ['F', 'Friday'], ['S', 'Saturday']]

const toMs = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)))
const toDate = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const monthName = (month: string) => new Date(toMs(`${month}-01`)).toLocaleDateString('en-US', {timeZone: 'UTC', month: 'long', year: 'numeric'})
const dayName = (date: string) => new Date(toMs(date)).toLocaleDateString('en-US', {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'})

/** "2027-03" plus or minus some months */
function addMonths(month: string, change: number) {
    const date = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + change, 1))
    return toDate(date.getTime()).slice(0, 7)
}

/** The days to draw: whole weeks (Sunday first) covering the month, so 4 to 6 rows. */
function monthGrid(month: string): string[][] {
    const first = toMs(`${month}-01`)
    const daysInMonth = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate()
    const leading = new Date(first).getUTCDay()
    const weeks = Math.ceil((leading + daysInMonth) / 7)
    return Array.from({length: weeks}, (_, week) =>
        Array.from({length: 7}, (_, day) => toDate(first + (week * 7 + day - leading) * DAY_MS)))
}

export function RoyalCalendar({startMonth, ranges = [], markedDays = {}, selected, title = 'Plan by the calendar', legend = {}, showFreeDays = false, busyDays = []}: RoyalCalendarProps) {
    const [month, setMonth] = useState(startMonth)
    // jump to the new month when the page asks (e.g. a start date was just picked)
    useEffect(() => setMonth(startMonth), [startMonth])

    // "today" is the viewer's own date, so it's worked out in the browser only (the server may be in another time zone)
    const [today, setToday] = useState<string | null>(null)
    useEffect(() => {
        const now = new Date()
        setToday(toDate(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())))
    }, [])

    // gold first, so this trip wins over another trip on the same day
    const sortedRanges = [...ranges].sort((a, b) => (a.tone === 'gold' ? -1 : 0) - (b.tone === 'gold' ? -1 : 0))
    const rangeFor = (date: string) => sortedRanges.find((range) => date >= range.start && date <= range.end)
    const tonesUsed = new Set(ranges.map((range) => range.tone))
    const hasMarks = Object.keys(markedDays).length > 0
    // ADDED (busy days): a Set so each of the ~42 cells can ask "is this day busy?" quickly
    const busySet = new Set(busyDays)

    // ADDED: every day of the gold (this trip's) ranges that has no activity yet
    const freeDays = showFreeDays
        ? ranges.filter((range) => range.tone === 'gold').flatMap((range) => {
            const days: string[] = []
            for (let ms = toMs(range.start); ms <= toMs(range.end); ms += DAY_MS) days.push(toDate(ms))
            return days
        }).filter((date) => !markedDays[date])
        : []
    const isFree = (date: string) => freeDays.includes(date)
    const shortDay = (date: string) => new Date(toMs(date)).toLocaleDateString('en-US', {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric'})

    return (
        <section aria-label="Calendar" className="rounded-2xl border-[1.5px] border-navy bg-ivory p-4 shadow-card">
            <div className="flex items-center gap-2">
                <Crown size={20}/>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-bay">{title}</p>
            </div>

            {/* ADDED: the free days in words, so nobody has to work them out from the marks */}
            {showFreeDays && tonesUsed.has('gold') && (
                <p className="mt-2 text-sm text-navy">
                    {freeDays.length === 0
                        ? 'Every trip day has plans.'
                        : <><span className="font-bold">{freeDays.length === 1 ? 'Free day' : `${freeDays.length} free days`}:</span> {freeDays.map(shortDay).join(' · ')}</>}
                </p>
            )}

            {/* the month and the arrows to move between months */}
            <div className="mt-2 flex items-center justify-between gap-1 border-b border-gold pb-2">
                <button type="button" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-navy hover:bg-parchment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                    <span aria-hidden="true">‹</span>
                </button>
                <p aria-live="polite" className="text-center font-display text-xl font-semibold italic text-navy">{monthName(month)}</p>
                <button type="button" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-navy hover:bg-parchment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                    <span aria-hidden="true">›</span>
                </button>
            </div>

            <table className="mt-2 w-full table-fixed border-collapse text-center">
                <caption className="sr-only">{monthName(month)}</caption>
                <thead>
                <tr>
                    {WEEKDAYS.map(([short, full]) => (
                        <th key={full} scope="col" abbr={full} className="pb-1 text-[11px] font-bold text-bay">{short}</th>
                    ))}
                </tr>
                </thead>
                <tbody>
                {monthGrid(month).map((week) => (
                    <tr key={week[0]}>
                        {week.map((date) => {
                            const inMonth = date.slice(0, 7) === month
                            const range = rangeFor(date)
                            const activities = markedDays[date] ?? 0
                            const isSelected = date === selected
                            const isToday = date === today
                            // range days form one band: rounded only at the first and last day
                            const free = isFree(date)
                            const band = range === undefined ? '' : [
                                // CHANGED: a free day is a lighter gold, so busy and free days look different at a glance
                                range.tone === 'gold' ? (free ? 'bg-gold/30' : 'bg-gold') : 'bg-bay/15',
                                date === range.start || new Date(toMs(date)).getUTCDay() === 0 ? 'rounded-l-full' : '',
                                date === range.end || new Date(toMs(date)).getUTCDay() === 6 ? 'rounded-r-full' : '',
                            ].join(' ')
                            const label = [
                                dayName(date),
                                range?.label,
                                activities > 0 ? `${activities} ${activities === 1 ? 'activity' : 'activities'}` : null,
                                free ? 'free day' : null,
                                busySet.has(date) ? 'you are busy (Google Calendar)' : null,
                                isSelected ? 'picked date' : null,
                                isToday ? 'today' : null,
                            ].filter(Boolean).join(' · ')

                            return (
                                <td key={date} className="p-0 py-0.5">
                                    <div className={`relative flex h-10 flex-col items-center justify-center ${band} ${inMonth ? '' : 'opacity-40'}`}>
                                        <span className="sr-only">{label}</span>
                                        <span aria-hidden="true"
                                              className={`flex h-8 w-8 items-center justify-center rounded-full text-sm leading-none text-navy
                                                  ${isSelected ? 'bg-white font-bold ring-2 ring-ruby' : ''}
                                                  ${isToday ? 'font-bold underline decoration-ruby decoration-2 underline-offset-4' : ''}`}>
                                            {Number(date.slice(8, 10))}
                                        </span>
                                        {activities > 0 && (
                                            // CHANGED: every day with activities shows how many beside the gem (gem 1, gem 2, ...).
                                            // aria-hidden: the day's label above already says the count
                                            <span aria-hidden="true" className="absolute bottom-0 flex items-center gap-px">
                                                <Gem color="ruby" size={9}/>
                                                <span className="text-[9px] font-bold leading-none text-navy">{activities}</span>
                                            </span>
                                        )}
                                        {/* ADDED (busy days): a small navy dot in the corner; the day's label above says it in words */}
                                        {busySet.has(date) && (
                                            <span aria-hidden="true" className="absolute right-1 top-0.5 h-1.5 w-1.5 rounded-full bg-navy"/>
                                        )}
                                        {free && (
                                            <span aria-hidden="true" className="absolute bottom-0 text-[9px] font-bold uppercase leading-none tracking-[0.06em] text-navy">free</span>
                                        )}
                                    </div>
                                </td>
                            )
                        })}
                    </tr>
                ))}
                </tbody>
            </table>

            {/* the legend: every color and mark is explained in words */}
            <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-gold pt-2 text-xs text-navy">
                {tonesUsed.has('gold') && (
                    <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-5 rounded-full bg-gold"/>{showFreeDays ? 'Trip day with plans' : (legend.gold ?? 'This trip')}</li>
                )}
                {freeDays.length > 0 && (
                    <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-5 rounded-full bg-gold/30"/>Free trip day</li>
                )}
                {tonesUsed.has('indigo') && (
                    <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-5 rounded-full bg-bay/15 ring-1 ring-bay/30"/>{legend.indigo ?? 'Other trips'}</li>
                )}
                {hasMarks && (
                    <li className="flex items-center gap-1.5"><Gem color="ruby" size={11}/>Activities (number = how many)</li>
                )}
                {busySet.size > 0 && (
                    <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-navy"/>You're busy (Google Calendar)</li>
                )}
                {selected && (
                    <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3.5 w-3.5 rounded-full bg-white ring-2 ring-ruby"/>Picked date</li>
                )}
                <li className="flex items-center gap-1.5"><span aria-hidden="true" className="font-bold underline decoration-ruby decoration-2 underline-offset-2">1</span>Today</li>
            </ul>
        </section>
    )
}

/**
 * How many activities start on each day, for the calendar's gems: "2027-03-12" -> 2.
 * Activity times are kept as UTC wall-clock times, so the UTC date is the trip day. Unscheduled ones are skipped.
 * @param activities anything with a startDatetime (Date or null)
 * @param skipId leave this activity out (the one being edited)
 */
export function activityDayCounts(activities: { id: string, startDatetime: Date | null }[], skipId?: string): Record<string, number> {
    const counts: Record<string, number> = {}
    for (const activity of activities) {
        if (activity.startDatetime === null || activity.id === skipId) continue
        const day = activity.startDatetime.toISOString().slice(0, 10)
        counts[day] = (counts[day] ?? 0) + 1
    }
    return counts
}

/**
 * Trips as calendar ranges (dates are midnight UTC, so the UTC date is the calendar day).
 * @param trips the trips to show
 * @param tone gold for this trip, indigo for other trips
 * @param skipId leave this trip out (the one being edited)
 */
export function tripRanges(trips: { id: string, title: string, startDate: Date, endDate: Date }[], tone: CalendarRange['tone'], skipId?: string): CalendarRange[] {
    return trips
        .filter((trip) => trip.id !== skipId)
        .map((trip) => ({
            start: trip.startDate.toISOString().slice(0, 10),
            end: trip.endDate.toISOString().slice(0, 10),
            label: trip.title,
            tone,
        }))
}
