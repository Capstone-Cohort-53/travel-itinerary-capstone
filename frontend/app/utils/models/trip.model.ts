import {z} from 'zod'
import {v7 as uuid} from "uuid";
import type {Status} from "~/utils/interfaces/Status";
import {deleteRequest, failedRequestStatus, getRequest, postRequest, putRequest, REQUEST_TIMEOUT_MS, REST_URL} from "~/utils/request.utils";
import type {SignedInUser} from "~/utils/session.server";

// a whole trip, mirroring the backend's TripSchema (backend/src/apis/trip/trip.model.ts)
export const TripSchema =
    z.object({
        id: z
            .uuidv7('please provide a valid uuid for trip'),
        ownerId: z
            .uuidv7('please provide a valid uuid for trip'),
        description: z
            .string('please provide a valid description')
            .max(360,'please provide a description of 360 characters or less').nullable(),
        createdAt: z
            .coerce.date('please provide a valid created at').nullable(),
        title:z
            .string('please provide a valid title')
            .max(255,'please provide a valid name (255 characters)'),
        image: z
            .url('please provide a valid image')
            .max(255,'please provide a valid image (255 characters)'),
        destination: z
            .string('please provide a valid destination')
            .max(255,'please provide a valid destination (255 characters)'),

        startDate:z
            .coerce.date('please provide a valid startDate'),

        endDate:z
            .coerce.date('please provide a valid endDate'),    })
export type Trip = z.infer<typeof TripSchema>;

// only what the create trip form lets the user type.
// id is made by postTrip and ownerId comes from the API's session: neither is in the form.
// Every value is a string because that is what an <input> holds.
export const NewTripSchema = z.object({
    title: z.string('please provide a trip name')
        .trim()
        .min(1, 'please provide a trip name')
        .max(255, 'please provide a trip name of 255 characters or less'),
    destination: z.string('please provide a destination')
        .trim()
        .min(1, 'please provide a destination')
        .max(255, 'please provide a destination of 255 characters or less'),
    startDate: z.iso.date('please provide a start date'),
    endDate: z.iso.date('please provide an end date'),
    // the backend allows 360 characters
    description: z.string('please provide a valid description')
        .trim()
        .max(360, 'please keep the description to 360 characters or less'),
}).refine(
    // same rule as the database: a trip cannot end before it starts (YYYY-MM-DD compares correctly as text)
    (trip) => trip.endDate >= trip.startDate,
    {message: 'the end date cannot be before the start date', path: ['endDate']}
)
export type NewTrip = z.infer<typeof NewTripSchema>

export type TripResult = { status: Status; trip: Trip | null }

/**
 * GET /apis/trip/:tripId: one trip, only if the signed-in user owns it or is a member.
 * Never throws: every failure comes back as a Status.
 */
export async function getTrip(tripId: string, signedInUser: SignedInUser): Promise<TripResult> {
    const status = await getRequest(`/trip/${tripId}`, signedInUser);
    if (status.status !== 200) {
        return {status, trip: null}
    }

    const validationResult = TripSchema.safeParse(status.data)
    if (!validationResult.success) {
        return {
            status: {status: 502, data: null, message: 'Could not read this trip. Please try again.'},
            trip: null
        }
    }
    return {status, trip: validationResult.data}
}

export type TripsResult = { status: Status; trips: Trip[] }

/**
 * GET /apis/trip: every trip the signed-in user owns or has joined, soonest first.
 * Never throws: every failure comes back as a Status.
 */
export async function getMyTrips(signedInUser: SignedInUser): Promise<TripsResult> {
    const status = await getRequest('/trip', signedInUser);
    if (status.status !== 200) {
        return {status, trips: []}
    }

    const validationResult = TripSchema.array().safeParse(status.data)
    if (!validationResult.success) {
        return {
            status: {status: 502, data: null, message: 'Could not read your trips. Please try again.'},
            trips: []
        }
    }
    return {status, trips: validationResult.data}
}

export async function getTripByTripId(tripId: string, signedInUser:SignedInUser): Promise<Trip | null> {
    const {trip} = await getTrip(tripId, signedInUser)
    return trip
}

/**
 * POST /apis/trip: creates a trip owned by the signed-in user.
 *
 * The id is made here (UUIDv7), because the API expects the client to send it.
 * The owner is never sent: the API takes it from its own session.
 * Never throws: every failure comes back as a Status.
 *
 * @param data the validated form values
 * @param user the signed-in user, from requireSignedInUser
 * @param image the trip's image. The form does not ask for one, but the API requires it
 * @returns 200 with the new trip in `data`, otherwise the failure's status and message
 */
export async function postTrip(data: NewTrip, user: SignedInUser, image: string): Promise<Status> {
    // serverValidate hands back the raw form values, so trim here
    const description = data.description.trim()
    const trip = {
        id: uuid(),
        title: data.title.trim(),
        destination: data.destination.trim(),
        description: description === '' ? null : description,
        startDate: data.startDate,
        endDate: data.endDate,
        image,
    }

    try {
        const response = await fetch(`${REST_URL}/trip`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: user.authorization,
                Cookie: user.cookie,
            },
            body: JSON.stringify(trip),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        })

        // parse the body defensively: an error response may not carry JSON
        const body = await response.json().catch(() => null)

        if (response.status === 201) {
            return {status: 200, data: body, message: 'Trip created!'}
        }

        return {
            status: response.status,
            data: null,
            message: body?.message ?? 'Could not create the trip. Please try again.',
        }
    } catch (error) {
        console.error('POST /trip failed:', error)
        return failedRequestStatus(error)
    }
}

/**
 * The saved trip as form values, so the Edit Trip form starts out showing it.
 * Trip dates are calendar dates kept as UTC midnight, so read them back in UTC.
 */
export function toTripForm(trip: Trip): NewTrip {
    return {
        title: trip.title,
        destination: trip.destination,
        startDate: trip.startDate.toISOString().slice(0, 10),
        endDate: trip.endDate.toISOString().slice(0, 10),
        description: trip.description ?? '',
    }
}

/**
 * PUT /apis/trip/:tripId: updates a trip. The API only lets the trip's owner do this.
 * The API replaces every field, so the trip's current image is sent back unchanged.
 * Never throws: every failure comes back as a Status.
 *
 * @param tripId the trip to update
 * @param data the validated form values
 * @param image the trip's current image
 * @param user the signed-in user, from requireSignedInUser
 * @returns 200 with the updated trip in `data`, otherwise the failure's status and message
 */
export async function putTrip(tripId: string, data: NewTrip, image: string, user: SignedInUser): Promise<Status> {
    // serverValidate hands back the raw form values, so trim here
    const description = data.description.trim()
    const status = await putRequest(`/trip/${tripId}`, {
        title: data.title.trim(),
        destination: data.destination.trim(),
        description: description === '' ? null : description,
        startDate: data.startDate,
        endDate: data.endDate,
        image,
    }, user)

    return status.status === 200
        ? {...status, message: 'Trip updated!'}
        : {...status, message: status.message ?? 'Could not update the trip. Please try again.'}
}


// ── ADDED: reuse a past trip ──

// the Reuse Trip form: only the new start date. The trip keeps its length,
// so the end date (and every activity) moves with it.
export const ReuseTripSchema = z.object({
    startDate: z.iso.date('please pick a start date'),
})
export type ReuseTrip = z.infer<typeof ReuseTripSchema>

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * The copy's last day for a given start date: the same number of days as the original trip.
 * Shown on the Reuse page before saving, so the user sees exactly what they'll get.
 * @param trip the trip being reused
 * @param startDate the new start date, "YYYY-MM-DD"
 * @returns the new end date, "YYYY-MM-DD"
 */
export function reusedEndDate(trip: Pick<Trip, 'startDate' | 'endDate'>, startDate: string): string {
    const length = trip.endDate.getTime() - trip.startDate.getTime()
    return new Date(new Date(`${startDate}T00:00Z`).getTime() + length).toISOString().slice(0, 10)
}

/**
 * POST /apis/trip/:tripId/copy: copies a trip and its activities into a new trip owned by the
 * signed-in user, starting on `startDate`. Never throws: every failure comes back as a Status.
 * @returns 200 with the new trip in `data`, otherwise the failure's status and message
 */
/** ADDED: deletes a trip for good, with its activities, invites and members (the API only lets its owner). */
export async function deleteTrip(tripId: string, user: SignedInUser): Promise<Status> {
    const status = await deleteRequest(`/trip/${tripId}`, user)
    return status.status === 200
        ? {...status, message: 'Trip deleted.'}
        : {...status, message: status.message ?? 'Could not delete this trip. Please try again.'}
}

export async function copyTrip(tripId: string, data: ReuseTrip, user: SignedInUser): Promise<Status> {
    const status = await postRequest(`/trip/${tripId}/copy`, {startDate: data.startDate}, user)
    if (status.status !== 201) {
        return {...status, message: status.message ?? 'Could not reuse this trip. Please try again.'}
    }
    const trip = TripSchema.safeParse(status.data)
    return trip.success
        ? {status: 200, data: trip.data, message: 'Trip copied!'}
        : {status: 502, data: null, message: 'The trip was copied, but its details could not be read. Check My Trips.'}
}

/**
 * "In 102 days", "Tomorrow", "Starts today", "Underway" or "Ended", counted in UTC days
 * because trip dates are stored as midnight UTC. Used for the My Trips countdown.
 */
export function tripCountdown(startDate: Date, endDate: Date, now: Date = new Date()): string {
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    const days = Math.round((startDate.getTime() - today) / DAY_MS)
    if (days > 1) return `In ${days} days`
    if (days === 1) return 'Tomorrow'
    if (days === 0) return 'Starts today'
    return today <= endDate.getTime() ? 'Underway' : 'Ended'
}
