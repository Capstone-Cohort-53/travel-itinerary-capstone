import {z} from "zod";
import {MemberSchema} from "~/utils/models/member.model";
import {ProfileSchema} from "~/utils/models/profile.model";
import type {SignedInUser} from "~/utils/session.server";
import {deleteRequest, getRequest, postRequest, putRequest} from "~/utils/request.utils";
import type {Status} from "~/utils/interfaces/Status";
import {TripSchema} from "~/utils/models/trip.model";

export const TripInviteSchema = z.object({
    id: z.uuidv7(),
    invitedBy: z.uuidv7(),
    tripId: z.uuidv7(),
    acceptedProfileId: z.uuidv7().nullable(),
    name: z.string('please provide a valid name'),
    cellNumber: z.string().max(20).nullable(),
    createdAt: z.coerce.date('Please provide a valid created at').nullable(),
    email: z.email().nullable(),
    expiresAt: z.coerce.date().nullable(),
    status: z.enum(['pending', 'accepted', 'declined', 'expired']),
    token: z.string().length(64)
})

export type TripInvite = z.infer<typeof TripInviteSchema>


export const TripTravelerSchema = z.object({
    invite: TripInviteSchema.omit({token: true}),
    member: MemberSchema.nullable(),
    profile: ProfileSchema.nullable(),
})
export type TripTraveler = z.infer<typeof TripTravelerSchema>
/**
 * Every traveler on a trip (invite + member + profile).
 * Returns null when the list couldn't be loaded, instead of an empty list: an empty list
 * looked like "nobody was invited" and showed 0 invited / 0 going, which was misleading.
 */
export async function getTripInviteKitchenSink(tripId: string, signedInUser: SignedInUser): Promise<TripTraveler[] | null>{
    const status = await getRequest(`/trip/${tripId}/invite/kitchen-sink`, signedInUser)
    if (status.status !== 200) {
        return null
    }
    const validationResult= TripTravelerSchema.array().safeParse(status.data)
    return validationResult.success ? validationResult.data : null
}


/**
 * What the invite form's inputs hold. Every input is a string, and an empty
 * string means "not provided". Used by TanStack Form in the browser and again
 * by the route action on the server.
 */
// ── invite expiry ──
// An expiry DATE means "the invite works through the end of that day". It used to be saved as
// midnight UTC, which is 5 PM the DAY BEFORE in New Mexico, so invites died early (and picking
// today made one that was expired as soon as it was sent).

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000

/** "2026-11-30": today's date on this device's own clock. */
export function localDateString(date: Date = new Date()): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** Tomorrow on this device's own clock: the earliest expiry the invite form offers. */
export function tomorrowDateString(): string {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    return localDateString(tomorrow)
}

/**
 * Today's date in the last time zone on Earth to reach midnight (UTC−12).
 * Used for the server-side check, which can't know the organizer's time zone:
 * an expiry date on or before this is "today or earlier" for everyone.
 */
function earliestTodayOnEarth(): string {
    return new Date(Date.now() - TWELVE_HOURS_MS).toISOString().slice(0, 10)
}

/**
 * The moment an invite with this expiry date stops working: the very end of that date in the
 * last time zone on Earth (23:59:59 at UTC−12), so it lasts through the whole day wherever
 * the invitee is. "2026-12-01" → "2026-12-01T23:59:59-12:00".
 */
export function inviteExpiryMoment(date: string): string {
    return `${date}T23:59:59-12:00`
}

export const INVITE_EXPIRY_TOO_SOON = 'The invite has to last past today: pick tomorrow or later.'

export const TripInviteFormSchema = z.object({
    name: z.string().trim().min(1, 'Please enter a name.').max(64, 'Name must be 64 characters or fewer.'),
    email: z.union([z.literal(''), z.email('Please enter a valid email.').max(255, 'Email is too long.')]),
    cellNumber: z.string().trim().max(20, 'Cell number must be 20 characters or fewer.'),
    // no same-day (or past) expiry; the form also checks against the organizer's own "today"
    expiresAt: z.union([
        z.literal(''),
        z.iso.date('Please pick a valid date.').refine((date) => date > earliestTodayOnEarth(), INVITE_EXPIRY_TOO_SOON),
    ]),
}).refine(
    (data) => data.email !== '' || data.cellNumber !== '',
    {message: 'Please provide an email or a cell number.', path: ['email']},
)
export type TripInviteForm = z.infer<typeof TripInviteFormSchema>

/** The body POST /trip/:tripId/invite expects. */
export type TripInviteRequest = {
    name: string,
    email?: string,
    cellNumber?: string,
    expiresAt: string | null,
}

export async function postTripInvite(tripId: string, body: TripInviteRequest, signedInUser: SignedInUser): Promise<Status> {
    return postRequest(`/trip/${tripId}/invite`, body, signedInUser)
}

/**
 * The roster's Edit row: a pending invite's name, email and cell number.
 * Same rules as the invite form; an empty string means "not provided".
 */
export const TripInviteEditFormSchema = z.object({
    name: z.string().trim().min(1, 'Please enter a name.').max(64, 'Name must be 64 characters or fewer.'),
    email: z.union([z.literal(''), z.email('Please enter a valid email.').max(255, 'Email is too long.')]),
    cellNumber: z.string().trim().max(20, 'Cell number must be 20 characters or fewer.'),
}).refine(
    (data) => data.email !== '' || data.cellNumber !== '',
    {message: 'Please provide an email or a cell number.', path: ['email']},
)
export type TripInviteEditForm = z.infer<typeof TripInviteEditFormSchema>

/** Fixes a pending invite's name, email or cell number (trip owner only). */
export async function putTripInvite(tripId: string, inviteId: string, body: TripInviteEditForm, signedInUser: SignedInUser): Promise<Status> {
    return putRequest(`/trip/${tripId}/invite/${inviteId}`, {
        name: body.name,
        email: body.email || null,          // '' means none
        cellNumber: body.cellNumber || null,
    }, signedInUser)
}

/**
 * ADDED (text invite): the invite link and a ready-to-send text message for ONE pending invite.
 * Owner only. The roster never carries the invite's secret token, so the API builds the link on demand.
 */
export const InviteLinkSchema = z.object({inviteLink: z.url(), message: z.string()})
export type InviteLink = z.infer<typeof InviteLinkSchema>

export async function getTripInviteLink(tripId: string, inviteId: string, signedInUser: SignedInUser): Promise<Status> {
    return getRequest(`/trip/${tripId}/invite/${inviteId}/link`, signedInUser)
}

/** Removes a traveler: deletes their invite and, if they accepted, their spot on the trip (trip owner only). */
export async function deleteTripInvite(tripId: string, inviteId: string, signedInUser: SignedInUser): Promise<Status> {
    return deleteRequest(`/trip/${tripId}/invite/${inviteId}`, signedInUser)
}


/**
 * What the public GET /trip-invite/:token endpoint returns: only what the
 * accept-invitation page needs (no email, phone, token, or ids).
 */
export const InvitationPreviewSchema = z.object({
    inviteeName: z.string(),
    organizerName: z.string(),
    status: z.enum(['pending', 'accepted', 'declined', 'expired']),
    expiresAt: z.coerce.date().nullable(),
    trip: TripSchema.pick({title: true, destination: true, startDate: true, endDate: true, image: true}),
})
export type InvitationPreview = z.infer<typeof InvitationPreviewSchema>

/** Looks up an invitation by its secret token. Public: no signed-in user needed. */
export async function getTripInviteByToken(token: string): Promise<InvitationPreview | null> {
    const status = await getRequest(`/trip-invite/${token}`)
    const validationResult = InvitationPreviewSchema.safeParse(status.data)
    return validationResult.success ? validationResult.data : null
}
