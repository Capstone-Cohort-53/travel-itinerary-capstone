import {adultsAndChildren, type AttendanceGroup} from "~/utils/attendance";

/**
 * The small print inside an Attendance / Royal Headcount tile, under its big number:
 * the headcount (Going and Maybe only, since only they bring people) and who gave that answer.
 * Moved inside the tiles from the single "Headcount: …" line that used to sit under them.
 * Text color comes from the tile, so it stays readable on dark and light tiles.
 */
export function AttendanceTileDetails({group, showHeadcount}: { group: AttendanceGroup, showHeadcount: boolean }) {
    if (group.count === 0) return null
    return (
        <dd className="mt-2 space-y-1 break-words text-xs leading-snug">
            {showHeadcount && (
                <p>
                    {/* nowrap keeps the number beside the word in narrow tiles */}
                    <span className="whitespace-nowrap">Headcount: <span className="font-bold">{group.adults + group.children}</span></span>
                    <span className="block">{adultsAndChildren(group)}</span>
                </p>
            )}
            <p className="opacity-90">{group.names.join(', ')}</p>
        </dd>
    )
}
