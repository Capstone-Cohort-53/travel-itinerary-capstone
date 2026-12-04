import {z} from "zod";
import type {Route} from "./+types/calendar";
import {endSession, requireSignedInUser} from "~/utils/session.server";
import {getTrip} from "~/utils/models/trip.model";
import {getActivitiesByTripId} from "~/utils/models/activity.model";
import {buildTripCalendar, calendarFileName} from "~/utils/ics";

/**
 * GET /trip-itinerary/:tripId/calendar.ics — the "Add to my calendar" download.
 * A resource route: no page, just the .ics file built from the trip and its activities.
 * Anyone who can see the trip (the organizer, or anyone who accepted an invite) can download it.
 */
export async function loader({request, params}: Route.LoaderArgs) {
    const user = await requireSignedInUser(request);

    const idResult = z.uuidv7().safeParse(params.tripId);
    if (!idResult.success) {
        throw new Response('That is not a valid trip link.', {status: 404});
    }
    const tripId = idResult.data;

    const [tripResult, activitiesResult] = await Promise.all([getTrip(tripId, user), getActivitiesByTripId(tripId, user)]);
    if (tripResult.status.status === 401 || tripResult.status.status === 403) {
        throw await endSession(request);
    }
    if (tripResult.trip === null) {
        throw new Response('This trip could not be found, or you are not a member of it.', {status: 404});
    }

    // each event links back to the trip, on whatever address the site is being opened from
    const tripUrl = new URL(`/trip-itinerary/${tripId}`, request.url).toString();
    const calendar = buildTripCalendar(tripResult.trip, activitiesResult.activities, tripUrl);

    return new Response(calendar, {
        headers: {
            'Content-Type': 'text/calendar; charset=utf-8',
            // CHANGED: "inline" (was "attachment"). Desktop browsers still save the file, but iPhone Safari opens its
            // "Add to Calendar" sheet instead of the generic download share sheet
            'Content-Disposition': `inline; filename="${calendarFileName(tripResult.trip.title)}"`,
            'Cache-Control': 'no-store',
        },
    });
}
