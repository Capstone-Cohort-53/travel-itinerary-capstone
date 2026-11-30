import type {Request, Response} from 'express'
import {z} from 'zod/v4'
import {v7} from 'uuid'

import {
    ChecklistItemRequestSchema,
    ChecklistItemUpdateSchema,
    type ChecklistItemWithNames,
    deleteChecklistItem,
    insertChecklistItem,
    selectChecklistItemById,
    selectChecklistItemsForProfile,
    updateChecklistItem
} from "./checklist.model.ts"
import {sendError, sendServerError, sendZodError} from "../../utils/response.utils.ts"
import {selectTripDetailById, type Trip} from "../trip/trip.model.ts"

// ── Trip checklist controllers: /apis/trip/:tripId/checklist ──
// Who may do what:
//  - only travelers on the trip (the owner or someone who accepted an invite) reach the checklist at all
//  - a private item: only the person who added it can see, edit or delete it
//  - a shared item: everyone on the trip can see, check off and rename it;
//    only the person who added it or the trip owner can delete it


/**
 * The steps every checklist request shares: signed in, a valid trip id, and on that trip.
 * Sends the error itself and returns null when a step fails.
 */
async function requireTraveler(request: Request, response: Response): Promise<{ trip: Trip, profileId: string } | null> {
    const profileId = request.session.profile?.id
    if (profileId === undefined) {
        sendError(request, response, 401, 'Please login to see the checklist.')
        return null
    }

    const paramsResult = z.object({tripId: z.uuidv7('please provide a valid uuid for trip')}).safeParse(request.params)
    if (!paramsResult.success) {
        sendZodError(request, response, paramsResult.error)
        return null
    }

    // null when the trip doesn't exist OR this person isn't on it: both are a 404, so nobody learns which trips exist
    const trip = await selectTripDetailById(paramsResult.data.tripId, profileId)
    if (trip === null) {
        sendError(request, response, 404, 'Trip not found.')
        return null
    }
    return {trip, profileId}
}

/**
 * The item named in the URL, only if it's on this trip and this person may see it
 * (theirs, or on the shared list). Sends a 404 and returns null otherwise.
 */
async function findVisibleItem(request: Request, response: Response, tripId: string, profileId: string): Promise<ChecklistItemWithNames | null> {
    const itemResult = z.uuidv7('please provide a valid uuid for checklist item').safeParse(request.params.itemId)
    if (!itemResult.success) {
        sendZodError(request, response, itemResult.error)
        return null
    }

    const item = await selectChecklistItemById(itemResult.data)
    // someone else's private item answers exactly like a missing one
    if (item === null || item.tripId !== tripId || (!item.shared && item.profileId !== profileId)) {
        sendError(request, response, 404, 'Checklist item not found.')
        return null
    }
    return item
}


/**
 * @endpoint GET /apis/trip/:tripId/checklist
 * @returns 200 with the signed-in traveler's private items and the trip's shared items (check `shared` to tell them apart)
 */
export async function getChecklistController(request: Request, response: Response): Promise<void> {
    try {
        const traveler = await requireTraveler(request, response)
        if (traveler === null) return

        const items = await selectChecklistItemsForProfile(traveler.trip.id, traveler.profileId)
        response.status(200).json(items)
    } catch (error: any) {
        console.error(error)
        sendServerError(request, response)
    }
}

/**
 * @endpoint POST /apis/trip/:tripId/checklist   body: { name: "Pack toothbrush", shared?: boolean }
 * @returns 201 with the new item
 */
export async function postChecklistItemController(request: Request, response: Response): Promise<void> {
    try {
        const traveler = await requireTraveler(request, response)
        if (traveler === null) return

        const bodyResult = ChecklistItemRequestSchema.safeParse(request.body)
        if (!bodyResult.success) {
            sendZodError(request, response, bodyResult.error)
            return
        }

        // id from the server, creator from the session, never from the body
        const created = await insertChecklistItem({
            id: v7(),
            tripId: traveler.trip.id,
            profileId: traveler.profileId,
            createdAt: null,
            done: false,
            doneBy: null,
            name: bodyResult.data.name,
            shared: bodyResult.data.shared
        })
        response
            .status(201)
            .location(`/apis/trip/${traveler.trip.id}/checklist/${created.id}`)
            .json(created)
    } catch (error: any) {
        console.error(error)
        sendServerError(request, response)
    }
}

/**
 * @endpoint PUT /apis/trip/:tripId/checklist/:itemId   body: { name: string, done: boolean }
 * @returns 200 with the updated item
 */
export async function putChecklistItemController(request: Request, response: Response): Promise<void> {
    try {
        const traveler = await requireTraveler(request, response)
        if (traveler === null) return

        const item = await findVisibleItem(request, response, traveler.trip.id, traveler.profileId)
        if (item === null) return

        const bodyResult = ChecklistItemUpdateSchema.safeParse(request.body)
        if (!bodyResult.success) {
            sendZodError(request, response, bodyResult.error)
            return
        }
        const {name, done} = bodyResult.data

        // remember who checked it off: the current user when it becomes done, the same person if it was
        // already done, and nobody once it's unchecked
        const doneBy = !done ? null : item.done ? item.doneBy : traveler.profileId

        const updated = await updateChecklistItem(item.id, name, done, doneBy)
        if (updated === null) {
            sendError(request, response, 404, 'Checklist item not found.')
            return
        }
        response.status(200).json(updated)
    } catch (error: any) {
        console.error(error)
        sendServerError(request, response)
    }
}

/**
 * @endpoint DELETE /apis/trip/:tripId/checklist/:itemId
 * @returns 200 with the deleted item
 */
export async function deleteChecklistItemController(request: Request, response: Response): Promise<void> {
    try {
        const traveler = await requireTraveler(request, response)
        if (traveler === null) return

        const item = await findVisibleItem(request, response, traveler.trip.id, traveler.profileId)
        if (item === null) return

        // a shared item can only be removed by whoever added it or by the trip's owner
        const isCreator = item.profileId === traveler.profileId
        const isOwner = traveler.trip.ownerId === traveler.profileId
        if (!isCreator && !isOwner) {
            sendError(request, response, 403, 'Only the person who added this item or the trip owner can remove it.')
            return
        }

        await deleteChecklistItem(item.id)
        response.status(200).json(item)
    } catch (error: any) {
        console.error(error)
        sendServerError(request, response)
    }
}
