import type {Request, Response} from 'express'
import {z} from 'zod/v4'
import {v7} from 'uuid'

import {
    ProposalRequestSchema,
    type Proposal,
    insertProposal,
    selectProposalById,
    selectProposalsByTripId,
    deleteProposal,
    insertProposalVote,
    deleteProposalVote,
    updateProposalActivityId
} from "./proposal.model.ts"

import {
    sendError,
    sendServerError,
    sendZodError
} from "../../utils/response.utils.ts"

import {selectTripDetailById, type Trip} from "../trip/trip.model.ts"
import {insertActivity} from "../activity/activity.model.ts"

// ── Royal Court voting: /apis/trip/:tripId/proposal ──
// Rules:
// - everyone on the trip (the owner, or anyone who accepted an invite) can see, propose and vote
// - a proposal can be deleted by the person who proposed it, or by the trip owner
// - only the trip owner can crown a proposal, which turns it into an activity
// - once crowned, a proposal can't be voted on or deleted anymore

const TripParamsSchema = z.object({tripId: z.uuidv7()})
const ProposalParamsSchema = z.object({tripId: z.uuidv7(), proposalId: z.uuidv7()})


/**
 * The trip, if the signed-in user can see it (owner or accepted invite); otherwise null.
 * A trip they can't see is answered the same as one that doesn't exist.
 */
async function findVisibleTrip(request: Request, tripId: string): Promise<Trip | null> {
    return await selectTripDetailById(tripId, request.session.profile?.id ?? '')
}


/**
 * The proposal, if it exists AND belongs to this trip, so nobody can reach another
 * trip's proposal by pairing it with a trip id they can see.
 */
async function findTripProposal(tripId: string, proposalId: string): Promise<Proposal | null> {
    const proposal = await selectProposalById(proposalId)
    return proposal !== null && proposal.tripId === tripId ? proposal : null
}


export async function getProposalsController(request: Request, response: Response): Promise<void> {
    try {
        // 1. validate the trip id from the URL
        const paramsResult = TripParamsSchema.safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const {tripId} = paramsResult.data

        // 2. the signed-in user must be on the trip
        if (await findVisibleTrip(request, tripId) === null) {
            sendError(request, response, 404, 'Trip not found.')
            return
        }

        // 3. send every proposal with its votes
        const proposals = await selectProposalsByTripId(tripId, request.session.profile?.id ?? '')
        response.status(200).json(proposals)
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}


export async function postProposalController(request: Request, response: Response): Promise<void> {
    try {
        // 1. validate the trip id from the URL and the body
        const paramsResult = TripParamsSchema.safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const {tripId} = paramsResult.data

        const bodyResult = ProposalRequestSchema.safeParse(request.body)
        if (!bodyResult.success) {
            sendZodError(request, response, bodyResult.error)
            return
        }

        // 2. the signed-in user must be on the trip
        const profileId = request.session.profile?.id ?? ''
        if (await findVisibleTrip(request, tripId) === null) {
            sendError(request, response, 404, 'Trip not found.')
            return
        }

        // 3. build the full proposal and save it
        const {data} = bodyResult
        const proposal: Proposal = {
            id: v7(),
            tripId,
            proposedBy: profileId,
            activityId: null,
            address: data.address ?? null,
            createdAt: null,
            description: data.description ?? null,
            lat: data.lat ?? null,
            lng: data.lng ?? null,
            location: data.location ?? null,
            name: data.name
        }
        const createdProposal = await insertProposal(proposal)

        // 4. the person who proposes it votes for it, like a "second" in a royal court
        await insertProposalVote(createdProposal.id, profileId)

        response
            .status(201)
            .location(`/apis/trip/${tripId}/proposal/${createdProposal.id}`)
            .json(createdProposal)
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}


export async function deleteProposalController(request: Request, response: Response): Promise<void> {
    try {
        // 1. validate the ids from the URL
        const paramsResult = ProposalParamsSchema.safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const {tripId, proposalId} = paramsResult.data

        // 2. the trip must be visible, and the proposal must belong to it
        const profileId = request.session.profile?.id ?? ''
        const trip = await findVisibleTrip(request, tripId)
        const proposal = trip === null ? null : await findTripProposal(tripId, proposalId)
        if (trip === null || proposal === null) {
            sendError(request, response, 404, 'Proposal not found.')
            return
        }

        // 3. only the person who proposed it, or the trip owner, can remove it
        if (proposal.proposedBy !== profileId && trip.ownerId !== profileId) {
            sendError(request, response, 403, 'Only the person who proposed this, or the trip owner, can remove it.')
            return
        }

        // 4. a crowned proposal is already an activity; remove the activity instead
        if (proposal.activityId !== null) {
            sendError(request, response, 409, 'This idea was already crowned and added to the itinerary.')
            return
        }

        await deleteProposal(proposalId)
        response.status(200).json({message: 'Proposal removed.'})
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}


/** POST adds the signed-in user's vote, DELETE takes it back. */
async function changeVote(request: Request, response: Response, vote: boolean): Promise<void> {
    try {
        // 1. validate the ids from the URL
        const paramsResult = ProposalParamsSchema.safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const {tripId, proposalId} = paramsResult.data

        // 2. the trip must be visible, and the proposal must belong to it
        const profileId = request.session.profile?.id ?? ''
        const trip = await findVisibleTrip(request, tripId)
        const proposal = trip === null ? null : await findTripProposal(tripId, proposalId)
        if (trip === null || proposal === null) {
            sendError(request, response, 404, 'Proposal not found.')
            return
        }

        // 3. voting is closed once it's crowned
        if (proposal.activityId !== null) {
            sendError(request, response, 409, 'Voting is closed: this idea was already crowned.')
            return
        }

        // 4. add or remove the vote (both are safe to repeat)
        if (vote) {
            await insertProposalVote(proposalId, profileId)
        } else {
            await deleteProposalVote(proposalId, profileId)
        }
        response.status(200).json({message: vote ? 'Vote counted.' : 'Vote removed.'})
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}

export async function postProposalVoteController(request: Request, response: Response): Promise<void> {
    await changeVote(request, response, true)
}

export async function deleteProposalVoteController(request: Request, response: Response): Promise<void> {
    await changeVote(request, response, false)
}


export async function postCrownProposalController(request: Request, response: Response): Promise<void> {
    try {
        // 1. validate the ids from the URL
        const paramsResult = ProposalParamsSchema.safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const {tripId, proposalId} = paramsResult.data

        // 2. the trip must be visible, and the proposal must belong to it
        const profileId = request.session.profile?.id ?? ''
        const trip = await findVisibleTrip(request, tripId)
        const proposal = trip === null ? null : await findTripProposal(tripId, proposalId)
        if (trip === null || proposal === null) {
            sendError(request, response, 404, 'Proposal not found.')
            return
        }

        // 3. only the trip owner crowns, and only once
        if (trip.ownerId !== profileId) {
            sendError(request, response, 403, 'Only the trip owner can crown an idea.')
            return
        }
        if (proposal.activityId !== null) {
            sendError(request, response, 409, 'This idea was already crowned.')
            return
        }

        // 4. turn it into an activity, with no date or time yet (the owner sets those when editing it)
        const activity = await insertActivity({
            id: v7(),
            tripId,
            address: proposal.address,
            cost: 0,
            description: proposal.description,
            endDatetime: null,
            lat: proposal.lat,
            lng: proposal.lng,
            location: proposal.location,
            mandatory: false,
            name: proposal.name,
            notes: null,
            startDatetime: null
        })
        await updateProposalActivityId(proposalId, activity.id)

        // 5. send the new activity back, so the page can link to its edit form
        response
            .status(201)
            .location(`/apis/trip/${tripId}/activity/${activity.id}`)
            .json(activity)
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}
