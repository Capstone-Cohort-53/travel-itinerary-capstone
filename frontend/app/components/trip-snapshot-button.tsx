import {useEffect, useState} from "react";
import {createPortal} from "react-dom";
import {makeTripSnapshot, type SnapshotTrip} from "~/utils/trip-snapshot";
import {goldButton, outlineButton} from "~/components/royal";

/**
 * ADDED: "Share trip snapshot": makes a picture of the trip's dates on a calendar (for a dog sitter, parents...)
 * and SHOWS it in a preview first (CHANGED: it used to download straight away, so nothing appeared on the page).
 * From the preview you can share it (phones: the share sheet) or download the JPG.
 */
export function TripSnapshotButton({trip, className}: { trip: SnapshotTrip, className: string }) {
    const [isWorking, setIsWorking] = useState(false)
    const [message, setMessage] = useState<string | undefined>(undefined)
    const [snapshot, setSnapshot] = useState<{ blob: Blob, url: string, fileName: string } | undefined>(undefined)

    // ADDED: while the preview is open, the page behind it must not scroll (that was the "funky" scrolling)
    useEffect(() => {
        if (!snapshot) return
        const previous = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => { document.body.style.overflow = previous }
    }, [snapshot])

    // free the picture's memory when it is replaced or the page is left
    useEffect(() => () => { if (snapshot) URL.revokeObjectURL(snapshot.url) }, [snapshot])

    async function make() {
        setIsWorking(true)
        setMessage(undefined)
        try {
            const blob = await makeTripSnapshot(trip)
            const fileName = `${trip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trip'}-snapshot.jpg`
            setSnapshot({blob, url: URL.createObjectURL(blob), fileName})
        } catch {
            setMessage("The snapshot couldn't be made right now. Please try again.")
        } finally {
            setIsWorking(false)
        }
    }

    function download() {
        if (!snapshot) return
        const link = document.createElement('a')
        link.href = snapshot.url
        link.download = snapshot.fileName
        document.body.appendChild(link)
        link.click()
        link.remove()
        setMessage(`Downloaded ${snapshot.fileName}.`)
    }

    async function share() {
        if (!snapshot) return
        const file = new File([snapshot.blob], snapshot.fileName, {type: 'image/jpeg'})
        try {
            await navigator.share({files: [file], title: trip.title})
        } catch (error) {
            // closing the share sheet is not an error
            if (!(error instanceof DOMException && error.name === 'AbortError')) setMessage("Sharing didn't work here. Use Download instead.")
        }
    }

    // only phones/tablets that can share files get the Share button
    const canShare = snapshot !== undefined && typeof navigator !== 'undefined' && !!navigator.canShare?.({files: [new File([snapshot.blob], snapshot.fileName, {type: 'image/jpeg'})]})

    return (
        <div className="flex flex-col">
            <button type="button" onClick={make} disabled={isWorking} className={className}>
                {isWorking ? 'Preparing…' : '🖼️ Share trip snapshot'}
            </button>
            {message && <p role="status" className="mt-2 max-w-sm text-sm text-navy">{message}</p>}

            {/* the preview: a dialog over the page, closed with the button or the Escape key */}
            {/* CHANGED: drawn on document.body (a portal), not inside the page, so the scroll-look layout, rod and navbar can't sit on top of it */}
            {snapshot && createPortal(
                <div role="dialog" aria-modal="true" aria-label="Trip snapshot preview"
                     onKeyDown={(event) => { if (event.key === 'Escape') setSnapshot(undefined) }}
                     className="fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto bg-navy/70 p-4">
                    <div className="my-6 w-full max-w-md rounded-2xl border-[1.5px] border-navy bg-ivory p-4 shadow-card">
                        <img src={snapshot.url} alt={`Calendar snapshot of ${trip.title}, ${trip.startDate} to ${trip.endDate}`} className="w-full rounded-lg"/>
                        <div className="mt-4 flex flex-wrap justify-center gap-3">
                            {canShare && <button type="button" onClick={share} className={goldButton}>Share</button>}
                            <button type="button" onClick={download} className={canShare ? outlineButton : goldButton}>Download JPG</button>
                            <button type="button" autoFocus onClick={() => setSnapshot(undefined)} className={outlineButton}>Close</button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    )
}
