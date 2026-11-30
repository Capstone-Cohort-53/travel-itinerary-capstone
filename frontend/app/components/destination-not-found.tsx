/**
 * Shown in the weather and "Know before you go" cards when the trip's destination can't be
 * found on the map (e.g. "test destination"). Not an outage, so no Try again: it explains
 * how to fix it instead (use a real city name in Edit trip).
 */
export function DestinationNotFound({destination, what}: { destination: string | null, what: string }) {
    return (
        <p role="status" className="mt-3 rounded-xl border-[1.5px] border-dashed border-bay bg-parchment/60 p-3 text-xs text-navy">
            {destination?.trim()
                ? <>We couldn't find <span className="font-bold">“{destination.trim()}”</span> on the map, so {what} can't be shown. </>
                : <>This trip has no destination yet, so {what} can't be shown. </>}
            Use a city name like “Kyoto, Japan” or “Santa Fe, NM” in <span className="font-bold">Edit trip</span>.
        </p>
    )
}
