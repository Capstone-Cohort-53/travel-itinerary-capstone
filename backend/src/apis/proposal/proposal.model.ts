import {z} from 'zod/v4'
import {sql} from "../../utils/database.utils.ts"

// ── Royal Court voting ──
// A proposal is an activity idea someone on the trip suggested. Everyone on the trip can
// vote for it (one vote each), and the organizer can "crown" it, which turns it into a real
// activity on the itinerary. Matches the proposal and proposal_vote tables in sql/project.sql.

// One proposal row. lat and lng are numeric columns, which Postgres sends back as strings,
// so z.coerce.number() turns them into real numbers (same as activity.model.ts).
export const ProposalSchema = z.object({
    id: z.uuidv7('please provide a valid uuid for proposal'),
    tripId: z.uuidv7('please provide a valid uuid for trip'),
    proposedBy: z.uuidv7('please provide a valid uuid for profile'),
    // set once the organizer crowns it: the id of the activity it became
    activityId: z.uuidv7('please provide a valid uuid for activity').nullable(),
    address: z.string('please provide a valid address')
        .max(255, 'please provide a valid address (255 characters)')
        .nullable(),
    createdAt: z.coerce.date('please provide a valid created at').nullable(),
    description: z.string('please provide a valid description')
        .max(1000, 'please keep the description to 1000 characters or less')
        .nullable(),
    lat: z.coerce.number('please provide a valid latitude')
        .min(-90, 'latitude must be between -90 and 90')
        .max(90, 'latitude must be between -90 and 90')
        .nullable(),
    lng: z.coerce.number('please provide a valid longitude')
        .min(-180, 'longitude must be between -180 and 180')
        .max(180, 'longitude must be between -180 and 180')
        .nullable(),
    location: z.string('please provide a valid location')
        .max(255, 'please provide a valid location (255 characters)')
        .nullable(),
    name: z.string('please provide a valid name')
        .trim()
        .min(1, 'please give the idea a name')
        .max(255, 'please provide a valid name (255 characters)')
})

export type Proposal = z.infer<typeof ProposalSchema>


// What the client sends for POST. id, tripId, proposedBy, activityId and createdAt come
// from the server, the URL or the session, so they're not in the body. Only name is required.
export const ProposalRequestSchema = ProposalSchema.pick({
    address: true,
    description: true,
    lat: true,
    lng: true,
    location: true,
    name: true
}).partial({
    address: true,
    description: true,
    lat: true,
    lng: true,
    location: true
})

export type ProposalRequest = z.infer<typeof ProposalRequestSchema>


// A proposal plus its votes, for the GET list: who proposed it, how many votes,
// who voted, and whether the signed-in user is one of them.
export const ProposalWithVotesSchema = ProposalSchema.extend({
    proposerName: z.string(),
    voteCount: z.coerce.number(),
    voterNames: z.array(z.string()),
    hasMyVote: z.boolean()
})

export type ProposalWithVotes = z.infer<typeof ProposalWithVotesSchema>


/**
 * Insert a new proposal.
 * @param proposal the full proposal to save
 */
export async function insertProposal(proposal: Proposal): Promise<Proposal> {
    const {id, tripId, proposedBy, activityId, address, description, lat, lng, location, name} = ProposalSchema.parse(proposal)
    const [row] = await sql`INSERT INTO proposal (id, trip_id, proposed_by, activity_id, address, description, lat, lng, location, name)
                            VALUES (${id}, ${tripId}, ${proposedBy}, ${activityId}, ${address}, ${description}, ${lat}, ${lng}, ${location}, ${name})
                            RETURNING id, trip_id, proposed_by, activity_id, address, created_at, description, lat, lng, location, name`
    return ProposalSchema.parse(row)
}


/**
 * Select one proposal by its id.
 * @param id the proposal's id
 */
export async function selectProposalById(id: string): Promise<Proposal | null> {
    const rowList = await sql`
        SELECT id, trip_id, proposed_by, activity_id, address, created_at, description, lat, lng, location, name
        FROM proposal
        WHERE id = ${id}`
    return ProposalSchema.array().max(1).parse(rowList)[0] ?? null
}


/**
 * Every proposal for a trip, with its votes. Open proposals come first, most votes first
 * (oldest first on a tie); crowned ones go to the bottom.
 * @param tripId the trip
 * @param profileId the signed-in user, to fill in hasMyVote
 */
export async function selectProposalsByTripId(tripId: string, profileId: string): Promise<ProposalWithVotes[]> {
    const rowList = await sql`
        SELECT proposal.id,
               proposal.trip_id,
               proposal.proposed_by,
               proposal.activity_id,
               proposal.address,
               proposal.created_at,
               proposal.description,
               proposal.lat,
               proposal.lng,
               proposal.location,
               proposal.name,
               proposer.name                                                         AS proposer_name,
               COUNT(proposal_vote.profile_id)                                       AS vote_count,
               COALESCE(ARRAY_AGG(voter.name ORDER BY voter.name)
                        FILTER (WHERE voter.id IS NOT NULL), '{}')                   AS voter_names,
               COALESCE(BOOL_OR(proposal_vote.profile_id = ${profileId}), false)     AS has_my_vote
        FROM proposal
            JOIN profile AS proposer ON proposer.id = proposal.proposed_by
            LEFT JOIN proposal_vote ON proposal_vote.proposal_id = proposal.id
            LEFT JOIN profile AS voter ON voter.id = proposal_vote.profile_id
        WHERE proposal.trip_id = ${tripId}
        GROUP BY proposal.id, proposer.name
        ORDER BY (proposal.activity_id IS NOT NULL), vote_count DESC, proposal.created_at`
    return ProposalWithVotesSchema.array().parse(rowList)
}


/**
 * Delete a proposal (its votes go with it, through ON DELETE CASCADE).
 * @param id the proposal's id
 */
export async function deleteProposal(id: string): Promise<void> {
    await sql`DELETE FROM proposal WHERE id = ${id}`
}


/**
 * Record a vote. Voting twice does nothing: the (proposal_id, profile_id) primary key allows one vote each.
 * @param proposalId the proposal voted for
 * @param profileId the person voting
 */
export async function insertProposalVote(proposalId: string, profileId: string): Promise<void> {
    await sql`INSERT INTO proposal_vote (proposal_id, profile_id)
              VALUES (${proposalId}, ${profileId})
              ON CONFLICT (proposal_id, profile_id) DO NOTHING`
}


/**
 * Take a vote back.
 * @param proposalId the proposal
 * @param profileId the person who voted
 */
export async function deleteProposalVote(proposalId: string, profileId: string): Promise<void> {
    await sql`DELETE FROM proposal_vote WHERE proposal_id = ${proposalId} AND profile_id = ${profileId}`
}


/**
 * Mark a proposal as crowned by linking it to the activity it became.
 * @param id the proposal's id
 * @param activityId the new activity's id
 */
export async function updateProposalActivityId(id: string, activityId: string): Promise<void> {
    await sql`UPDATE proposal SET activity_id = ${activityId} WHERE id = ${id}`
}
