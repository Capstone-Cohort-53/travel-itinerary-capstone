import {z} from "zod";
import {localDateString} from "~/utils/models/trip-invite.model";

/**
 * ADDED (busy days): asks the signed-in user's Google Calendar which days they are busy, so the trip
 * calendar can show them and they don't plan a trip over them.
 *
 * Privacy, in plain words:
 * - We ask Google only for the free/busy permission. Google tells us WHEN the user is busy, never
 *   the event's name, place or guests.
 * - This runs in the user's browser. The one-hour Google token is used here and thrown away: it is not
 *   sent to our server and nothing is saved in our database. A refresh forgets the busy days.
 */

/** The only Google Calendar permission we ask for: free/busy times, no event details. */
export const FREEBUSY_SCOPE = "https://www.googleapis.com/auth/calendar.freebusy";

const FREEBUSY_URL = "https://www.googleapis.com/calendar/v3/freeBusy";

// how far ahead to look, in windows: Google limits how long one free/busy question can be,
// so a year is asked as several shorter ones
const WINDOW_DAYS = 60;
const WINDOW_COUNT = 7;

const FreeBusyAnswerSchema = z.object({
    calendars: z.object({
        primary: z.object({
            busy: z.array(z.object({start: z.string(), end: z.string()})),
        }),
    }),
});

/** A message the user can understand; thrown by fetchBusyDays. */
export class BusyDaysError extends Error {}

/**
 * Every day that has any busy time, as "YYYY-MM-DD" in the user's own time zone.
 * A busy block that ends exactly at midnight does not count the next day (all-day events end at midnight).
 */
export function busyDaysFromIntervals(intervals: { start: string; end: string }[]): string[] {
    const days = new Set<string>();
    for (const {start, end} of intervals) {
        const endTime = new Date(end);
        const cursor = new Date(start);
        cursor.setHours(0, 0, 0, 0);
        while (cursor < endTime) {
            days.add(localDateString(cursor));
            cursor.setDate(cursor.getDate() + 1);
        }
    }
    return [...days].sort();
}

/**
 * Asks Google for the user's busy days from today for about a year.
 * @param accessToken the token Google's popup just gave the browser
 * @returns the busy days, "YYYY-MM-DD", oldest first
 * @throws BusyDaysError with a message that is safe to show
 */
export async function fetchBusyDays(accessToken: string): Promise<string[]> {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const windows = Array.from({length: WINDOW_COUNT}, (_, index) => {
        const timeMin = new Date(startOfToday);
        timeMin.setDate(timeMin.getDate() + index * WINDOW_DAYS);
        const timeMax = new Date(startOfToday);
        timeMax.setDate(timeMax.getDate() + (index + 1) * WINDOW_DAYS);
        return {timeMin: timeMin.toISOString(), timeMax: timeMax.toISOString()};
    });

    try {
        const answers = await Promise.all(windows.map(async (window) => {
            const response = await fetch(FREEBUSY_URL, {
                method: "POST",
                headers: {Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json"},
                body: JSON.stringify({...window, items: [{id: "primary"}]}),
            });
            if (response.status === 401) {
                throw new BusyDaysError("Google didn't accept the permission. Please try again.");
            }
            if (response.status === 403) {
                throw new BusyDaysError("Google Calendar isn't switched on for this app yet. Ask the site's organizer to enable it.");
            }
            if (!response.ok) {
                throw new BusyDaysError("Google Calendar couldn't answer. Please try again.");
            }
            const parsed = FreeBusyAnswerSchema.safeParse(await response.json());
            if (!parsed.success) {
                throw new BusyDaysError("Google Calendar sent an answer we couldn't read. Please try again.");
            }
            return parsed.data.calendars.primary.busy;
        }));
        return busyDaysFromIntervals(answers.flat());
    } catch (error) {
        if (error instanceof BusyDaysError) {
            throw error;
        }
        throw new BusyDaysError("Unable to reach Google Calendar. Please check your connection and try again.");
    }
}
