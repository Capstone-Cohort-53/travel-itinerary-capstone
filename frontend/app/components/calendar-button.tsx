import {useState} from "react";
import type {FormActionResponse} from "~/utils/interfaces/FormActionResponse";
import {StatusMessage} from "~/components/StatusMessage";

/**
 * "Add to my calendar": fetches the trip's .ics file, checks it really is a calendar,
 * then hands it to the browser as a download. A plain download link gave no feedback when
 * it failed (the browser just showed a failed download), so this reports what happened:
 * what was included, or why it didn't work.
 */
export function CalendarButton({tripId, className}: { tripId: string, className: string }) {
    const [isWorking, setIsWorking] = useState(false)
    const [result, setResult] = useState<FormActionResponse | undefined>(undefined)

    async function download() {
        setIsWorking(true)
        setResult(undefined)
        try {
            const response = await fetch(`/trip-itinerary/${tripId}/calendar.ics`, {signal: AbortSignal.timeout(15_000)})
            const text = await response.text()

            // an expired sign-in is answered with the home page, not a calendar
            if (!response.ok || !text.startsWith('BEGIN:VCALENDAR')) {
                const message = response.status === 404 && text.length < 200
                    ? text
                    : response.redirected || text.startsWith('<')
                        ? 'Your sign-in has expired. Please sign in again, then try once more.'
                        : "The calendar file couldn't be made right now. Please try again."
                setResult({success: false, status: {status: response.status, data: null, message}})
                return
            }

            // the server names the file after the trip, e.g. spring-escape-to-kyoto.ics
            const fileName = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ?? 'trip.ics'
            // ADDED: iPhone/iPad. A blob "download" only gets the share sheet there. Opening the file itself (not a download)
            // makes Safari show its "Add to Calendar" sheet. We open the copy we already fetched (a blob: address) because
            // the real .ics address gets asked for again without the sign-in cookie (it is SameSite=Strict) and lands on sign-in.
            // iPadOS 13+ reports itself as a Mac, hence the touch check.
            const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)
            if (isApple) {
                const url = URL.createObjectURL(new Blob([text], {type: 'text/calendar'}))
                window.location.assign(url)
                setTimeout(() => URL.revokeObjectURL(url), 60_000)
            } else {
                const url = URL.createObjectURL(new Blob([text], {type: 'text/calendar'}))
                const link = document.createElement('a')
                link.href = url
                link.download = fileName
                document.body.appendChild(link)
                link.click()
                link.remove()
                setTimeout(() => URL.revokeObjectURL(url), 10_000)
            }

            // say what's in it: the trip, plus how many activities had a time
            const activityCount = (text.match(/BEGIN:VEVENT/g) ?? []).length - 1
            setResult({
                success: true,
                warning: activityCount === 0,
                status: {
                    status: 200, data: null,
                    message: activityCount === 0
                        ? `Downloaded ${fileName}: it has the trip dates, but no activities have a start time yet, so none were included. Open the file to add it to your calendar.`
                        : `Downloaded ${fileName} with the trip dates and ${activityCount} ${activityCount === 1 ? 'activity' : 'activities'}. Open it to add them to your calendar. (Activities without a start time aren't included.)`,
                },
            })
        } catch {
            setResult({success: false, status: {status: 0, data: null, message: "Couldn't reach the site to make the calendar file. Check your connection and try again."}})
        } finally {
            setIsWorking(false)
        }
    }

    return (
        <div className="flex flex-col">
            <button type="button" onClick={download} disabled={isWorking} className={className}>
                {isWorking ? 'Preparing…' : '📅 Add to my calendar'}
            </button>
            {/* what happened, right under the button */}
            {result && <div className="max-w-sm">
                <StatusMessage actionData={result}/>
            </div>}
        </div>
    )
}
