import {useRevalidator} from "react-router";

/**
 * A "couldn't load this" message, in royal red, with a Try again button.
 * Used wherever part of a page failed to load, so the user is told what happened
 * instead of seeing a blank or misleading card (like "0 invited").
 *
 * By default, Try again re-runs the page's loader (no full reload). Pass `onRetry`
 * for things that load in the browser instead (weather, quick facts).
 */
export function LoadError({message, onRetry, compact = false}: { message: string, onRetry?: () => void, compact?: boolean }) {
    const revalidator = useRevalidator()
    const isRetrying = revalidator.state !== 'idle'

    return (
        <div role="alert" className={`rounded-xl border-[1.5px] border-royal-red bg-royal-red/5 text-royal-red ${compact ? 'p-3 text-xs' : 'p-4 text-sm'}`}>
            <p className="font-medium">{message}</p>
            <button type="button"
                    onClick={() => (onRetry ? onRetry() : void revalidator.revalidate())}
                    disabled={isRetrying}
                    className="mt-1 inline-flex min-h-11 items-center rounded-md px-1 font-bold underline decoration-[1.5px] underline-offset-4 hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-60">
                {isRetrying ? 'Trying again…' : 'Try again'}
            </button>
        </div>
    )
}
