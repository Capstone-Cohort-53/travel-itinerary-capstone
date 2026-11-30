import {z} from "zod/v4";
import {sql} from "../../utils/database.utils.ts";
// ADDED for copyTrip: new ids, the owner's invite token, and the owner's profile type
import {v7} from "uuid";
import crypto from "crypto";
import type {Profile} from "../profile/profile.model.ts";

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

/**
 * Insert a trip object into the database
 */

export async function insertTrip(trip:Trip) {
        //final check to make sure we have a full trip object before inserting it into the database
        //sql call to insert the tag into the database
        const{id,ownerId,title, description, destination, startDate, endDate, createdAt, image} = TripSchema.parse(trip)
        const[row] = await sql`INSERT INTO trip (id, owner_id, title, description, destination, start_date, end_date, image, created_at)
        VALUES(${id}, ${ownerId}, ${title}, ${description}, ${destination}, ${startDate}, ${endDate}, ${image}, now()) 
        RETURNING id, owner_id, title, description, destination, start_date, end_date, created_at, image`
//parse the inserted trip object and return it so that the information can be displayed to the end user
        return TripSchema.parse(row)
}



/**
 * select a trip by its id
 * @param id
 */
export async function selectTripById(id:string):
Promise<Trip|null> {
        const rowList= await sql `SELECT id, owner_id, title, description, destination, start_date, end_date, image, created_at FROM trip WHERE id=${id} `
        const result = TripSchema.array().max(1).parse(rowList)
        return result[0] ?? null
}

/**
 *Endpoint: GET "List a trip I own or belong to" - what the GET translates to in SQL :SELECT
 */

export async function selectTripsByProfileId(profileId: string) {
        //sql call to get the trip by profile from  the database
        const rowList = await sql`
        SELECT DISTINCT trip.id, trip.owner_id, trip.title, trip.description, trip.destination, trip.start_date, trip.end_date, trip.image, trip.created_at
        FROM trip
        LEFT JOIN member ON member.trip_id = trip.id
        LEFT JOIN trip_invite ON trip_invite.id = member.invite_id
        WHERE trip.owner_id =${profileId}
            OR trip_invite.accepted_profile_id = ${profileId}
            ORDER BY trip.start_date`
        return TripSchema.array().parse(rowList)
//parse the inserted trip object and return it so that the information can be displayed to the end user
}

/**
 *Endpoint: GET "View the details of a single trip" -
 * Returns the trip only if the profile owns it or has accepted an invite to it
 * what the GET translates to in SQL :SELECT
 */

export async function selectTripDetailById(tripId: string, profileId:string) {
        //sql call to get the trip by profile from  the database
        const rowList = await sql`
        SELECT DISTINCT trip.id, trip.owner_id, trip.title, trip.description, trip.destination, trip.start_date, trip.end_date, trip.image, trip.created_at
        FROM trip
        LEFT JOIN member ON member.trip_id = trip.id
        LEFT JOIN trip_invite ON trip_invite.id = member.invite_id
        WHERE trip.id =${tripId}
            AND (trip.owner_id = ${profileId} OR trip_invite.accepted_profile_id=${profileId})`
        const result = TripSchema.array().max(1).parse(rowList)
        return result [0] ?? null

}

/**
 * Endpoint: DELETE "Delete the trip by Id, only if the profile is the owner."
 */

export async function deleteTrip(tripId: string, profileId:string) {
        //sql call to get the trip by profile from  the database
        const rowList = await sql`
        DELETE FROM trip
        WHERE id =${tripId}  AND owner_id = ${profileId}
        RETURNING id, owner_id, title, description, destination, start_date, end_date, image, created_at`
        const result= TripSchema.array().max(1).parse(rowList)
        return result [0] ?? null
}

export async function updateTrip(
    tripId: string,
    profileId: string,
    trip: Omit <Trip, 'id' | 'ownerId' | 'createdAt'>
): Promise <Trip | null> {
        const {title, description, destination, startDate, endDate, image} = trip
        const rowList = await sql`
                UPDATE trip
                SET title= ${title},
                    description= ${description},
                    destination= ${destination},
                    start_date= ${startDate},
                    end_date= ${endDate},
                    image= ${image}
                WHERE id = ${tripId}
                  AND owner_id = ${profileId} RETURNING id, owner_id, title, description, destination, start_date, end_date, image, created_at`
                 const result = TripSchema.array().max(1).parse(rowList)
                  return result [0] ?? null
}


// ── ADDED: reuse a past trip ──

const DAY_MS = 24 * 60 * 60 * 1000

// what the client sends to copy a trip: only the new start date.
// The rest of the trip is copied, and the end date keeps the trip's length.
export const TripCopyRequestSchema = z.object({
        startDate: z.coerce.date('please provide a valid start date')
})

/**
 * Copy a trip and all of its activities into a brand new trip owned by `owner`.
 *
 * The copy starts on `startDate` and lasts as long as the original. Every activity moves
 * by the same number of days, so "Day 2 at 10am" stays Day 2 at 10am. Activity times are
 * stored as UTC wall-clock times, so adding whole days never changes the time of day.
 *
 * Only the trip and its activities are copied: travelers, invites, RSVPs and Royal Court
 * proposals belong to the old trip. Like a new trip, the owner gets an accepted invite and
 * an "owner" member row, so the copy shows up and works exactly like one made on Create Trip.
 *
 * Everything runs in one transaction: if any step fails, nothing is saved.
 *
 * @param source the trip to copy (the controller already checked the user may see it)
 * @param owner the signed-in user's profile, who becomes the copy's owner
 * @param startDate the copy's first day (midnight UTC, like every trip date)
 * @returns the new trip
 */
export async function copyTrip(source: Trip, owner: Profile, startDate: Date): Promise<Trip> {
        // whole days between the old start and the new start (can be negative)
        const days = Math.round((startDate.getTime() - source.startDate.getTime()) / DAY_MS)
        const endDate = new Date(source.endDate.getTime() + days * DAY_MS)
        const tripId = v7()
        const inviteId = v7()

        return sql.begin(async (transaction) => {
                // 1. the trip itself, with the new owner and dates
                const [row] = await transaction`
                INSERT INTO trip (id, owner_id, title, description, destination, start_date, end_date, image, created_at)
                VALUES (${tripId}, ${owner.id}, ${source.title}, ${source.description}, ${source.destination}, ${startDate}, ${endDate}, ${source.image}, now())
                RETURNING id, owner_id, title, description, destination, start_date, end_date, image, created_at`

                // 2. the owner's accepted invite and member row (same as postTripController does for a new trip)
                await transaction`
                INSERT INTO trip_invite (id, invited_by, trip_id, name, accepted_profile_id, cell_number, created_at, email, expires_at, status, token)
                VALUES (${inviteId}, ${owner.id}, ${tripId}, ${owner.name}, ${owner.id}, ${owner.cellNumber}, now(), ${owner.email}, null, 'accepted', ${crypto.randomBytes(32).toString('hex')})`
                await transaction`
                INSERT INTO member (id, invite_id, trip_id, adults, children, going, role)
                VALUES (${v7()}, ${inviteId}, ${tripId}, 1, 0, 'yes', 'owner')`

                // 3. every activity, moved by the same number of days. The id column defaults to
                // UUIDV7(), so each copy gets a new id. A null time stays null (null + interval is null)
                await transaction`
                INSERT INTO activity (trip_id, address, cost, description, end_datetime, lat, lng, location, mandatory, name, notes, start_datetime)
                SELECT ${tripId}, address, cost, description, end_datetime + make_interval(days => ${days}::int), lat, lng, location, mandatory, name, notes, start_datetime + make_interval(days => ${days}::int)
                FROM activity
                WHERE trip_id = ${source.id}`

                return TripSchema.parse(row)
        })
}
