import {adultsAndChildren, type AttendanceGroup} from "~/utils/attendance";

/**
 * The small print inside an Attendance / Royal Headcount tile, under its big number:
 * the headcount (Going and Maybe only, since only they bring people).
 * CHANGED: the names of who gave each answer are no longer listed in the tiles (they made the tiles long and crowded);
 * the Travelers & Invites roster still shows each person's RSVP.
 * Moved inside the tiles from the single "Headcount: …" line that used to sit under them.
 * Text color comes from the tile, so it stays readable on dark and light tiles.
 */
export function AttendanceTileDetails({group, showHeadcount}: { group: AttendanceGroup, showHeadcount: boolean }) {
    // nothing to show: no answers yet, or a tile without a headcount (Not going, No response)
    if (group.count === 0 || !showHeadcount) return null
    return (
        <dd className="mt-2 space-y-1 break-words text-xs leading-snug">
            <p>
                {/* nowrap keeps the number beside the word in narrow tiles */}
                <span className="whitespace-nowrap">Headcount: <span className="font-bold">{group.adults + group.children}</span></span>
                <span className="block">{adultsAndChildren(group)}</span>
            </p>
        </dd>
    )
}
