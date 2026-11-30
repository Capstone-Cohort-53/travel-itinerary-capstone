import {z} from 'zod'
import type {Status} from "~/utils/interfaces/Status";
import {deleteRequest, getRequest, postRequest, putRequest} from "~/utils/request.utils";
import type {SignedInUser} from "~/utils/session.server";

// ADDED: the trip checklist ("Getting ready"), mirroring backend/src/apis/checklist/checklist.model.ts.
// shared = false: on the signed-in traveler's private list. shared = true: on the trip's shared list.

export const ChecklistItemSchema = z.object({
    id: z.uuidv7(),
    tripId: z.uuidv7(),
    profileId: z.uuidv7(),
    createdAt: z.coerce.date().nullable(),
    done: z.boolean(),
    doneBy: z.uuidv7().nullable(),
    name: z.string(),
    shared: z.boolean(),
    // who added it and who checked it off, shown on the shared list
    addedByName: z.string(),
    doneByName: z.string().nullable(),
})
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>

// the "add an item" form: just the text (which list it goes on comes from which form was used)
export const NewChecklistItemSchema = z.object({
    name: z.string('please type something to add')
        .trim()
        .min(1, 'please type something to add')
        .max(255, 'please keep it to 255 characters or less'),
})
export type NewChecklistItem = z.infer<typeof NewChecklistItemSchema>

export type ChecklistResult = { status: Status; items: ChecklistItem[] }

/**
 * GET /apis/trip/:tripId/checklist: the signed-in traveler's private items plus the trip's shared items.
 * Never throws: every failure comes back as a Status.
 */
export async function getChecklist(tripId: string, user: SignedInUser): Promise<ChecklistResult> {
    const status = await getRequest(`/trip/${tripId}/checklist`, user)
    if (status.status !== 200) {
        return {status, items: []}
    }
    const validationResult = ChecklistItemSchema.array().safeParse(status.data)
    if (!validationResult.success) {
        return {status: {status: 502, data: null, message: 'Could not read the checklist. Please try again.'}, items: []}
    }
    return {status, items: validationResult.data}
}

/** POST /apis/trip/:tripId/checklist: adds an item to the private list, or the shared one when `shared` is true. */
export async function postChecklistItem(tripId: string, name: string, shared: boolean, user: SignedInUser): Promise<Status> {
    return postRequest(`/trip/${tripId}/checklist`, {name, shared}, user)
}

/** PUT /apis/trip/:tripId/checklist/:itemId: renames it and/or checks it off. */
export async function putChecklistItem(tripId: string, item: Pick<ChecklistItem, 'id' | 'name' | 'done'>, user: SignedInUser): Promise<Status> {
    return putRequest(`/trip/${tripId}/checklist/${item.id}`, {name: item.name, done: item.done}, user)
}

/** DELETE /apis/trip/:tripId/checklist/:itemId */
export async function deleteChecklistItem(tripId: string, itemId: string, user: SignedInUser): Promise<Status> {
    return deleteRequest(`/trip/${tripId}/checklist/${itemId}`, user)
}
