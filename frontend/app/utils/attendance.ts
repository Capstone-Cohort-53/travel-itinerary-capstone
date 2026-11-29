import type {TripTraveler} from "~/utils/models/trip-invite.model";

/** One RSVP answer's group: how many invites gave it, the people they're bringing, and who they are. */
export type AttendanceGroup = {
    count: number,
    adults: number,
    children: number,
    names: string[],
}

/** A trip's RSVPs, grouped by answer. */
export type Attendance = {
    invited: number,
    going: AttendanceGroup,
    maybe: AttendanceGroup,
    notGoing: AttendanceGroup,
    noResponse: AttendanceGroup,
}

function group(travelers: TripTraveler[]): AttendanceGroup {
    return {
        count: travelers.length,
        adults: travelers.reduce((sum, t) => sum + (t.member?.adults ?? 0), 0),
        children: travelers.reduce((sum, t) => sum + (t.member?.children ?? 0), 0),
        // the traveler's profile name once they've accepted, otherwise the name on the invite
        names: travelers.map((t) => t.profile?.name ?? t.invite.name),
    }
}

/**
 * Groups a trip's travelers by their RSVP. Shared by the Travelers & Invites page
 * (Attendance card) and the trip itinerary page (Royal Headcount card), so the two
 * always show the same numbers.
 */
export function getAttendance(travelers: TripTraveler[]): Attendance {
    return {
        invited: travelers.length,
        going: group(travelers.filter((t) => t.member?.going === 'yes')),
        maybe: group(travelers.filter((t) => t.member?.going === 'maybe')),
        notGoing: group(travelers.filter((t) => t.member?.going === 'no' || t.invite.status === 'declined')),
        noResponse: group(travelers.filter((t) => t.invite.status === 'pending')),
    }
}

/** "1 adult, 2 children" */
export function adultsAndChildren({adults, children}: AttendanceGroup): string {
    return `${adults} ${adults === 1 ? 'adult' : 'adults'}, ${children} ${children === 1 ? 'child' : 'children'}`
}
