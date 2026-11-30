import {z} from "zod";
import type {Status} from "~/utils/interfaces/Status";
import {deleteRequest, getRequest, postRequest} from "~/utils/request.utils";
import type {SignedInUser} from "~/utils/session.server";
import {ActivitySchema, type Activity} from "~/utils/models/activity.model";

// ── Royal Court voting ──
// one proposed activity idea with its votes, mirroring the backend's ProposalWithVotesSchema
// (backend/src/apis/proposal/proposal.model.ts)
export const ProposalSchema = z.object({
    id: z.uuidv7(),
    tripId: z.uuidv7(),
    proposedBy: z.uuidv7(),
    // set once the organizer crowns it: the activity it became
    activityId: z.uuidv7().nullable(),
    address: z.string().nullable(),
    createdAt: z.coerce.date().nullable(),
    description: z.string().nullable(),
    lat: z.coerce.number().nullable(),
    lng: z.coerce.number().nullable(),
    location: z.string().nullable(),
    name: z.string(),
    proposerName: z.string(),
    voteCount: z.coerce.number(),
    voterNames: z.array(z.string()),
    hasMyVote: z.boolean(),
})
export type Proposal = z.infer<typeof ProposalSchema>

export type ProposalsResult = { status: Status; proposals: Proposal[] }

/**
 * What the "Propose an idea" form holds. Every input is a string; empty means "not provided".
 * lat and lng are hidden inputs, filled only when the idea came from "Need ideas?".
 * Checked by the route's action before anything is sent to the API.
 */
export const ProposalFormSchema = z.object({
    name: z.string().trim().min(1, 'Please give the idea a name.').max(255, 'Name must be 255 characters or fewer.'),
    location: z.string().trim().max(255, 'Place must be 255 characters or fewer.'),
    address: z.string().trim().max(255, 'Address must be 255 characters or fewer.'),
    description: z.string().trim().max(1000, 'Please keep the description to 1000 characters or fewer.'),
    lat: z.union([z.literal(''), z.coerce.number().min(-90).max(90)]),
    lng: z.union([z.literal(''), z.coerce.number().min(-180).max(180)]),
})
export type ProposalForm = z.infer<typeof ProposalFormSchema>

/**
 * GET /apis/trip/:tripId/proposal: every proposal for a trip, most votes first.
 * Never throws: every failure comes back as a Status.
 */
export async function getProposals(tripId: string, user: SignedInUser): Promise<ProposalsResult> {
    const status = await getRequest(`/trip/${tripId}/proposal`, user)
    if (status.status !== 200) {
        return {status, proposals: []}
    }
    const validationResult = ProposalSchema.array().safeParse(status.data)
    if (!validationResult.success) {
        return {status: {status: 502, data: null, message: 'Could not read the Royal Court. Please try again.'}, proposals: []}
    }
    return {status, proposals: validationResult.data}
}

/** POST /apis/trip/:tripId/proposal: propose an idea (the proposer's vote is counted automatically). */
export async function postProposal(tripId: string, form: ProposalForm, user: SignedInUser): Promise<Status> {
    return postRequest(`/trip/${tripId}/proposal`, {
        name: form.name,
        // empty inputs are left out, so the API stores them as empty (null)
        location: form.location || undefined,
        address: form.address || undefined,
        description: form.description || undefined,
        lat: form.lat === '' ? undefined : form.lat,
        lng: form.lng === '' ? undefined : form.lng,
    }, user)
}

/** POST or DELETE /apis/trip/:tripId/proposal/:proposalId/vote: vote for an idea, or take the vote back. */
export async function setProposalVote(tripId: string, proposalId: string, vote: boolean, user: SignedInUser): Promise<Status> {
    const path = `/trip/${tripId}/proposal/${proposalId}/vote`
    return vote ? postRequest(path, {}, user) : deleteRequest(path, user)
}

/** DELETE /apis/trip/:tripId/proposal/:proposalId: remove an idea (its proposer, or the trip owner). */
export async function deleteProposal(tripId: string, proposalId: string, user: SignedInUser): Promise<Status> {
    return deleteRequest(`/trip/${tripId}/proposal/${proposalId}`, user)
}

/**
 * POST /apis/trip/:tripId/proposal/:proposalId/crown: the trip owner crowns an idea,
 * which becomes an activity on the itinerary. Returns the new activity on success.
 */
export async function crownProposal(tripId: string, proposalId: string, user: SignedInUser): Promise<{ status: Status, activity: Activity | null }> {
    const status = await postRequest(`/trip/${tripId}/proposal/${proposalId}/crown`, {}, user)
    if (status.status !== 201) {
        return {status, activity: null}
    }
    const validationResult = ActivitySchema.safeParse(status.data)
    return {status, activity: validationResult.success ? validationResult.data : null}
}
