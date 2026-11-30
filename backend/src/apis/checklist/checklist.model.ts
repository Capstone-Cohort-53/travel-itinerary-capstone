import {z} from 'zod/v4'
import {sql} from "../../utils/database.utils.ts"

// ── Trip checklist ("Getting ready") ──
// Each trip has a private checklist per traveler (shared = false: only its creator sees it)
// and one shared checklist (shared = true: everyone on the trip sees, adds, checks off and edits it).
// Matches the checklist_item table in sql/trip-checklist.sql.

export const ChecklistItemSchema = z.object({
    id: z.uuidv7('please provide a valid uuid for checklist item'),
    tripId: z.uuidv7('please provide a valid uuid for trip'),
    profileId: z.uuidv7('please provide a valid uuid for profile'),
    createdAt: z.coerce.date('please provide a valid created at').nullable(),
    done: z.boolean('done must be true or false'),
    doneBy: z.uuidv7('please provide a valid uuid for profile').nullable(),
    name: z.string('please provide a valid name')
        .trim()
        .min(1, 'please provide a name')
        .max(255, 'please keep it to 255 characters or less'),
    shared: z.boolean('shared must be true or false')
})
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>

// what the API sends back: the item plus who added it and who checked it off, for the shared list
export const ChecklistItemWithNamesSchema = ChecklistItemSchema.extend({
    addedByName: z.string(),
    doneByName: z.string().nullable()
})
export type ChecklistItemWithNames = z.infer<typeof ChecklistItemWithNamesSchema>

// POST body: the item's text, and which list it goes on (private unless shared is true)
export const ChecklistItemRequestSchema = ChecklistItemSchema.pick({name: true}).extend({
    shared: z.boolean('shared must be true or false').default(false)
})

// PUT body: rename it and/or check it off. Which list it's on never changes.
export const ChecklistItemUpdateSchema = ChecklistItemSchema.pick({name: true, done: true})


// the columns every query returns, with the two names joined in from profile.
// A function, so each query gets its own fresh piece of SQL to nest inside it
const selectWithNames = () => sql`
    SELECT checklist_item.id, checklist_item.trip_id, checklist_item.profile_id, checklist_item.created_at,
           checklist_item.done, checklist_item.done_by, checklist_item.name, checklist_item.shared,
           added_by.name AS added_by_name, done_by.name AS done_by_name
    FROM checklist_item
    JOIN profile AS added_by ON added_by.id = checklist_item.profile_id
    LEFT JOIN profile AS done_by ON done_by.id = checklist_item.done_by`


/**
 * Every item this traveler may see on a trip: their own private items and the whole shared list.
 * Unchecked items come first, then oldest first, so the list reads in the order things were added.
 */
export async function selectChecklistItemsForProfile(tripId: string, profileId: string): Promise<ChecklistItemWithNames[]> {
    const rowList = await sql`
        ${selectWithNames()}
        WHERE checklist_item.trip_id = ${tripId}
          AND (checklist_item.shared OR checklist_item.profile_id = ${profileId})
        ORDER BY checklist_item.done, checklist_item.created_at, checklist_item.id`
    return ChecklistItemWithNamesSchema.array().parse(rowList)
}

/** One item by its id, or null. The controller decides whether the user may see it. */
export async function selectChecklistItemById(id: string): Promise<ChecklistItemWithNames | null> {
    const rowList = await sql`
        ${selectWithNames()}
        WHERE checklist_item.id = ${id}`
    return ChecklistItemWithNamesSchema.array().max(1).parse(rowList)[0] ?? null
}

/** Save a new item and return it with the names filled in. */
export async function insertChecklistItem(item: ChecklistItem): Promise<ChecklistItemWithNames> {
    const {id, tripId, profileId, done, doneBy, name, shared} = ChecklistItemSchema.parse(item)
    await sql`
        INSERT INTO checklist_item (id, trip_id, profile_id, created_at, done, done_by, name, shared)
        VALUES (${id}, ${tripId}, ${profileId}, now(), ${done}, ${doneBy}, ${name}, ${shared})`
    // read it back so the response has the same shape as the list (with names)
    const saved = await selectChecklistItemById(id)
    if (saved === null) throw new Error('checklist item vanished right after it was saved')
    return saved
}

/** Rename and/or check off an item. doneBy is who checked it off (null when unchecked). */
export async function updateChecklistItem(id: string, name: string, done: boolean, doneBy: string | null): Promise<ChecklistItemWithNames | null> {
    await sql`
        UPDATE checklist_item
        SET name = ${name}, done = ${done}, done_by = ${doneBy}
        WHERE id = ${id}`
    return selectChecklistItemById(id)
}

/** Delete an item by its id. */
export async function deleteChecklistItem(id: string): Promise<void> {
    await sql`DELETE FROM checklist_item WHERE id = ${id}`
}
