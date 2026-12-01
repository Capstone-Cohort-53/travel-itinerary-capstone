import type {Request, Response} from 'express'
import * as crypto from 'crypto'
import {Resend} from 'resend'
import {buildInviteEmail} from './trip-invite.email.ts'
import {z} from 'zod/v4'
import {v7} from 'uuid'



import {
    TripInviteRequestSchema,
    TripInviteSummarySchema,
    insertTripInvite,
    selectTripInviteByToken, type TripInvite,
    selectTripInvitesByTripId,
    selectTripInviteById,
    deleteTripInvite,
    updateTripInvite, selectKitchenSinkByTripId,
    TripInviteDetailsSchema, updateTripInviteDetails


} from "./trip-invite.model.ts"

import {
    sendError,
    sendServerError,
    sendZodError
} from "../../utils/response.utils.ts"


import {isUniqueViolation} from "../../utils/database.utils.ts"
import {selectTripById, type Trip} from "../trip/trip.model.ts";
import {selectProfileByProfileId} from "../profile/profile.model.ts";
import type {Profile} from "../profile/profile.model.ts";



export async function postTripInviteController(
    request: Request,
    response: Response
): Promise<void> {
    try {

        const validationResult = TripInviteRequestSchema.safeParse(request.body)

        if (!validationResult.success) {
            sendZodError(request, response, validationResult.error)
            return
        }

        const profile = request.session.profile
        const profileId = profile?.id
        if (!profileId) {
            sendError(request, response, 401, 'You must be logged in to invite someone to a trip.')
            return
        }



        // Build out trip invite object

        const {data} = validationResult
        const {name, cellNumber, email, expiresAt} = data
        const tripId = String(request.params.tripId)


        // TODO add check to make sure the person creating trip invite owns the trip
        const trip = await selectTripById(tripId)
        if (trip?.ownerId !== profileId){
            sendError(request, response, 401, 'You must be the trip owner to send invitations.')
            return
        }




        //create a trip from the validated result (Redundant but in other cases not all info is sent from the client)
        const tripInvite: TripInvite = {
            id: v7(),
            invitedBy: profileId,
            tripId,
            name,
            acceptedProfileId: null,
            cellNumber:cellNumber ?? null,
            createdAt: null,
            email: email ?? null,
            expiresAt: expiresAt ?? null,
            status: "pending",
            token: crypto.randomBytes(32).toString('hex')
        }
        // Insert trip invite object into the database FIRST (moved up), so the email is only
        // sent for an invite that exists: if saving fails, nobody gets a link that leads nowhere
        const createdTripInvite = await insertTripInvite(tripInvite)

        // whether the invite email went out: true, false (it failed), or null (no email
        // address, only a cell number). Sent back so the page can tell the organizer.
        let emailSent: boolean | null = null
        if (email) {
            // a delivery failure never fails the invite request (the invite is already saved),
            // but it's logged and reported back instead of being silently swallowed.
            // The link points at the frontend's accept-invitation/:token page. The backend is only
            // reached server-to-server (http://backend:4200), so the request's own host
            // can't be used; PUBLIC_URL is the address people open in their browser.
            const publicUrl: string = (process.env.PUBLIC_URL ?? 'http://localhost:5173').replace(/\/+$/, '')
            const inviteLink: string = `${publicUrl}/accept-invitation/${tripInvite.token}`
            emailSent = await sendInviteEmail(email, inviteLink, trip, name, profile.name, tripInvite.expiresAt)
                .then(() => true)
                .catch(mailError => {
                    console.error('Invite email failed to send:', mailError)
                    return false
                })
        }

        // Send result to the end user, plus whether the email went out
        response
            .status(201)
            .location(`/apis/trip-invite/${tripInvite.id}`)
            .json({ ...createdTripInvite, emailSent })


    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}


export async function getTripInviteByTokenController (request: Request, response: Response): Promise<void> {
    try {
        // 1. validate the token from the URL (32 random bytes = 64 hex characters)
        const paramsResult = z.object({ token: z.string().length(64) }).safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }

        // 2. find the invitation
        const invite = await selectTripInviteByToken(paramsResult.data.token)
        if (invite === null) {
            sendError(request, response, 404, 'Invitation not found.')
            return
        }

        // 3. get the trip and the organizer's profile
        const trip = await selectTripById(invite.tripId)
        const organizer = await selectProfileByProfileId(invite.invitedBy)
        if (trip === null || organizer === null) {
            sendError(request, response, 404, 'Invitation not found.')
            return
        }

        // 4. a past expiration date counts as expired
        const isExpired = invite.expiresAt !== null && invite.expiresAt < new Date()

        // 5. send ONLY what the acceptance page needs: no email, phone, token, or ids
        response.status(200).json({
            inviteeName: invite.name,
            organizerName: organizer.name,
            status: isExpired ? 'expired' : invite.status,
            expiresAt: invite.expiresAt,
            trip: {
                title: trip.title,
                destination: trip.destination,
                startDate: trip.startDate,
                endDate: trip.endDate,
                image: trip.image
            }
        })
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}


export async function declineTripInviteController (request: Request, response: Response): Promise<void> {
    try {
        // 1. validate the token from the URL (32 random bytes = 64 hex characters)
        const paramsResult = z.object({ token: z.string().length(64) }).safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }

        // 2. find the invitation
        const invite = await selectTripInviteByToken(paramsResult.data.token)
        if (invite === null) {
            sendError(request, response, 404, 'Invitation not found.')
            return
        }

        // 3. a past expiration date means it can't be answered anymore
        if (invite.expiresAt !== null && invite.expiresAt < new Date()) {
            sendError(request, response, 410, 'This invite has expired.')
            return
        }

        // 4. only a pending invite can be declined
        if (invite.status !== 'pending') {
            sendError(request, response, 409, `This invitation has already been ${invite.status}.`)
            return
        }

        // 5. mark it declined and save it
        await updateTripInvite({ ...invite, status: 'declined' })

        // 6. let the invitee know it worked
        response.status(200).json({ message: 'Invitation declined.' })
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}


export async function getTripInvitesController (request: Request, response: Response): Promise<void> {
    try {
        // 1. validate the trip id from the URL
        const paramsResult = z.object({ tripId: z.uuidv7() }).safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const { tripId } = paramsResult.data

        // 2. the trip must exist...
        const trip = await selectTripById(tripId)
        if (trip === null) {
            sendError(request, response, 404, 'Trip not found.')
            return
        }

        // 3. ...and belong to the signed-in user
        if (trip.ownerId !== request.session.profile?.id) {
            sendError(request, response, 403, 'Only the trip owner can view invitations.')
            return
        }

        // 4. send the list (token is left out by the model)
        const invites = await selectTripInvitesByTripId(tripId)
        response.status(200).json(invites)
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}


export async function getTripInviteByIdController (request: Request, response: Response): Promise<void> {
    try {
        // 1. validate both ids from the URL
        const paramsResult = z.object({ tripId: z.uuidv7(), inviteId: z.uuidv7() }).safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const { tripId, inviteId } = paramsResult.data

        // 2. the trip must exist and belong to the signed-in user
        const trip = await selectTripById(tripId)
        if (trip === null) {
            sendError(request, response, 404, 'Trip not found.')
            return
        }
        if (trip.ownerId !== request.session.profile?.id) {
            sendError(request, response, 403, 'Only the trip owner can view invitations.')
            return
        }

        // 3. the invite must exist AND belong to this trip, so an owner can't
        //    read another trip's invite by pairing their trip id with it
        const invite = await selectTripInviteById(inviteId)
        if (invite === null || invite.tripId !== tripId) {
            sendError(request, response, 404, 'Invitation not found.')
            return
        }

        // 4. send the invite without its secret token
        response.status(200).json(TripInviteSummarySchema.parse(invite))
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}


export async function deleteTripInviteController (request: Request, response: Response): Promise<void> {
    try {
        // 1. validate both ids from the URL
        const paramsResult = z.object({ tripId: z.uuidv7(), inviteId: z.uuidv7() }).safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const { tripId, inviteId } = paramsResult.data

        // 2. the trip must exist and belong to the signed-in user
        const trip = await selectTripById(tripId)
        if (trip === null) {
            sendError(request, response, 404, 'Trip not found.')
            return
        }
        if (trip.ownerId !== request.session.profile?.id) {
            sendError(request, response, 403, 'Only the trip owner can revoke invitations.')
            return
        }

        // 3. the invite must exist AND belong to this trip, so an owner can't
        //    delete another trip's invite by pairing their trip id with it
        const invite = await selectTripInviteById(inviteId)
        if (invite === null || invite.tripId !== tripId) {
            sendError(request, response, 404, 'Invitation not found.')
            return
        }

        // 4. the owner is on the roster too (their own accepted invite); they can't remove themselves
        if (invite.acceptedProfileId === trip.ownerId) {
            sendError(request, response, 400, "You can't remove yourself from your own trip.")
            return
        }

        // 5. revoke it (and, if they had accepted, take them off the trip)
        await deleteTripInvite(inviteId)
        response.status(200).json({ message: 'Traveler removed.' })
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}

/**
 * PUT /apis/trip/:tripId/invite/:inviteId
 * Lets the trip owner fix a pending invite's name, email or cell number (e.g. a typo).
 * Accepted invites are locked: those travelers' details come from their own profile.
 */
export async function putTripInviteController (request: Request, response: Response): Promise<void> {
    try {
        const paramsResult = z.object({ tripId: z.uuidv7(), inviteId: z.uuidv7() }).safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const { tripId, inviteId } = paramsResult.data

        const bodyResult = TripInviteDetailsSchema.safeParse(request.body)
        if (!bodyResult.success) {
            sendZodError(request, response, bodyResult.error)
            return
        }

        // the trip must exist and belong to the signed-in user
        const trip = await selectTripById(tripId)
        if (trip === null) {
            sendError(request, response, 404, 'Trip not found.')
            return
        }
        if (trip.ownerId !== request.session.profile?.id) {
            sendError(request, response, 403, 'Only the trip owner can edit invitations.')
            return
        }

        // the invite must belong to this trip, and still be waiting for an answer
        const invite = await selectTripInviteById(inviteId)
        if (invite === null || invite.tripId !== tripId) {
            sendError(request, response, 404, 'Invitation not found.')
            return
        }
        if (invite.status !== 'pending') {
            sendError(request, response, 409, 'Only pending invitations can be edited.')
            return
        }

        const updatedInvite = await updateTripInviteDetails(inviteId, bodyResult.data)
        // never send the token back: it is the invite's secret link
        const { token: _token, ...inviteWithoutToken } = updatedInvite
        response.status(200).json(inviteWithoutToken)
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}

/**
 * GET /apis/trip/:tripId/invite/:inviteId/link
 * ADDED (text invite): gives the trip owner the invite link plus a ready-to-send text message for
 * ONE pending invite, so the frontend can open the phone's Messages app. The roster endpoints
 * never include the token (it is the invite's secret), so the link is only built here, on demand,
 * after checking that the signed-in user owns the trip.
 */
export async function getTripInviteLinkController (request: Request, response: Response): Promise<void> {
    try {
        // 1. validate both ids from the URL
        const paramsResult = z.object({ tripId: z.uuidv7(), inviteId: z.uuidv7() }).safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const { tripId, inviteId } = paramsResult.data

        // 2. the trip must exist and belong to the signed-in user
        const trip = await selectTripById(tripId)
        if (trip === null) {
            sendError(request, response, 404, 'Trip not found.')
            return
        }
        if (trip.ownerId !== request.session.profile?.id) {
            sendError(request, response, 403, 'Only the trip owner can text invitations.')
            return
        }

        // 3. the invite must exist AND belong to this trip (an owner can't read another trip's link)
        const invite = await selectTripInviteById(inviteId)
        if (invite === null || invite.tripId !== tripId) {
            sendError(request, response, 404, 'Invitation not found.')
            return
        }

        // 4. only a pending invite that has not run out is worth texting
        if (invite.status !== 'pending' || (invite.expiresAt !== null && invite.expiresAt < new Date())) {
            sendError(request, response, 409, 'Only pending invitations that have not expired can be texted.')
            return
        }

        // 5. same link the email uses: PUBLIC_URL + /accept-invitation/:token
        const publicUrl: string = (process.env.PUBLIC_URL ?? 'http://localhost:5173').replace(/\/+$/, '')
        const inviteLink: string = `${publicUrl}/accept-invitation/${invite.token}`
        const organizerName = request.session.profile?.name ?? 'Your host'
        const message = `Hi ${invite.name}! ${organizerName} invited you to ${trip.title} in ${trip.destination} on TripsQueen. Reply to the invitation here: ${inviteLink}`

        response.status(200).json({ inviteLink, message })
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}

/**
 * Builds and sends the trip-invitation email via Resend. The returned promise
 * rejects on any failure (missing API key, or Resend refusing the message),
 * so callers should handle errors with `.catch()` or a try/catch.
 *
 * Needs RESEND_API_KEY and RESEND_DOMAIN (a domain verified in Resend) in project.env.
 *
 * @param to the invitee's email address
 * @param inviteLink the absolute invite-response URL to embed in the message
 * @param trip the trip the recipient is being invited to (its destination appears in the email)
 * @param name the invitee's name, shown in the greeting
 * @param organizerName the name of the trip owner sending the invite
 * @param expiresAt when the invite stops working, shown in the email; null when it never expires
 * @returns a promise that resolves once Resend accepts the message
 */
async function sendInviteEmail (to: string, inviteLink: string, trip: Trip, name: string, organizerName: string, expiresAt: Date | null): Promise<void> {
    const resend = new Resend(process.env.RESEND_API_KEY)

    // the royal-summons email (TripsQueen branding, who/where/when and a countdown) lives in
    // trip-invite.email.ts; it replaces the old bare-link email that looked like phishing
    const { subject, html, text } = buildInviteEmail({
        inviteeName: name,
        organizerName,
        tripTitle: trip.title,
        destination: trip.destination,
        startDate: trip.startDate,
        endDate: trip.endDate,
        inviteLink,
        expiresAt
    })

    // Resend reports failures in `error` instead of throwing, so turn them into a rejection
    const { error } = await resend.emails.send({
        from: `TripsQueen <invites@${process.env.RESEND_DOMAIN as string}>`,
        to,
        subject,
        html,
        text
    })
    if (error) {
        throw new Error(`Resend rejected the invite email: ${error.name}: ${error.message}`)
    }
}

export async function getTripInvitesKitchenSinkController (request: Request, response: Response): Promise<void> {
    try {
        // 1. validate the trip id from the URL
        const paramsResult = z.object({ tripId: z.uuidv7() }).safeParse(request.params)
        if (!paramsResult.success) {
            sendZodError(request, response, paramsResult.error)
            return
        }
        const { tripId } = paramsResult.data


        const invites = await selectKitchenSinkByTripId(tripId)
        response.status(200).json(invites)
    } catch (error: unknown) {
        console.error(error)
        sendServerError(request, response)
    }
}