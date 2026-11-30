import {useEffect, useState} from "react";
import {findQuickFacts, type QuickFactsResult} from "~/utils/quick-facts";
import {LoadError} from "~/components/load-error";
import {DestinationNotFound} from "~/components/destination-not-found";
import {eyebrow} from "~/components/royal";

/**
 * "Know before you go" card on the trip itinerary: local currency and today's exchange rate,
 * the time difference, and public holidays during the trip (closed shops or packed crowds).
 * Loads in the browser after the page shows. When it can't, it says why: the place couldn't be
 * found, or the place search is down (with Try again). A single fact that fails says "Not available".
 */

// "16 hours ahead of you", "1½ hours behind you", "the same time as you"
function timeDifference(hours: number): string {
    if (hours === 0) return 'Same time as you'
    const amount = Math.abs(hours)
    const whole = Math.floor(amount)
    const text = amount === whole ? String(whole) : amount - whole === 0.5 ? `${whole || ''}½` : amount.toFixed(2)
    return `${text} ${amount === 1 ? 'hour' : 'hours'} ${hours > 0 ? 'ahead of' : 'behind'} you`
}

// "1 USD = 159.54 JPY": small rates get more decimals, so the euro reads 0.86 rather than 1
function formatRate(rate: number): string {
    return rate.toLocaleString('en-US', {maximumFractionDigits: rate < 10 ? 3 : 2})
}

function formatDay(isoDate: string, options: Intl.DateTimeFormatOptions): string {
    return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {timeZone: 'UTC', ...options})
}

export function QuickFactsCard({destination, startDate, endDate}: { destination: string | null, startDate: Date, endDate: Date }) {
    const [result, setResult] = useState<QuickFactsResult | 'loading'>('loading')
    // bumped by Try again, to ask the services once more
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        let isCurrent = true
        setResult('loading')
        void findQuickFacts(destination, new Date(startDate), new Date(endDate)).then((found) => {
            if (isCurrent) setResult(found)
        })
        return () => {
            isCurrent = false
        }
    }, [destination, new Date(startDate).getTime(), new Date(endDate).getTime(), attempt])

    const facts = result !== 'loading' && result.status === 'ok' ? result.facts : null

    const factClass = 'min-w-0 rounded-xl border-[1.5px] border-navy bg-ivory px-4 py-3 text-navy'
    // CHANGED (restyle): text one step bigger in this card (labels 12px, fine print 13px, values 15px), since Jost reads smaller
    const factLabel = 'text-xs font-bold uppercase tracking-[0.14em] text-bay'

    return (
        <section aria-labelledby="quick-facts" className="rounded-2xl border-[1.5px] border-navy bg-white p-5 sm:p-6">
            <h2 id="quick-facts" className={eyebrow}>
                Know before you go{facts ? ` · ${facts.countryName}` : ''}
            </h2>

            {result === 'loading' ? (
                <p role="status" className="mt-3 text-sm italic text-bay">Sending the royal scouts ahead…</p>
            ) : result.status === 'not-found' ? (
                <DestinationNotFound destination={destination} what="local currency, time and holidays"/>
            ) : facts === null ? (
                <div className="mt-3">
                    <LoadError compact message="The place search isn't answering right now, so these facts can't be looked up."
                               onRetry={() => setAttempt(attempt + 1)}/>
                </div>
            ) : (
                <dl className="mt-3 grid gap-2.5 sm:grid-cols-3">
                    {/* currency and today's rate */}
                    <div className={factClass}>
                        <dt className={factLabel}>💰 Currency</dt>
                        <dd className="mt-1">
                            {facts.currency === null ? (
                                <span className="text-sm text-bay">Not available</span>
                            ) : (
                                <>
                                    <span className="block font-display text-lg font-extrabold leading-tight">{facts.currency.name} ({facts.currency.code})</span>
                                    <span className="mt-0.5 block text-[15px] text-bay">
                                        {facts.currency.isHome
                                            ? 'Same as home: no exchange needed'
                                            : facts.currency.rate === null
                                                ? "Today's rate isn't available"
                                                : `1 USD = ${formatRate(facts.currency.rate)} ${facts.currency.code}`}
                                    </span>
                                    {facts.currency.rateDate && (
                                        <span className="mt-0.5 block text-[13px] text-bay">
                                            Rate from {formatDay(facts.currency.rateDate, {month: 'short', day: 'numeric'})}, via Frankfurter
                                        </span>
                                    )}
                                </>
                            )}
                        </dd>
                    </div>

                    {/* time difference from the reader's own clock */}
                    <div className={factClass}>
                        <dt className={factLabel}>🕰️ Local time</dt>
                        <dd className="mt-1">
                            {facts.time === null ? (
                                <span className="text-sm text-bay">Not available</span>
                            ) : (
                                <>
                                    <span className="block font-display text-lg font-extrabold leading-tight">{timeDifference(facts.time.hoursAhead)}</span>
                                    <span className="mt-0.5 block text-[15px] text-bay">
                                        Right now there: {new Date().toLocaleTimeString('en-US', {timeZone: facts.time.timeZone, hour: 'numeric', minute: '2-digit', weekday: 'short'})}
                                    </span>
                                </>
                            )}
                        </dd>
                    </div>

                    {/* public holidays on the trip's days */}
                    <div className={factClass}>
                        <dt className={factLabel}>🎉 Holidays during the trip</dt>
                        <dd className="mt-1">
                            {facts.holidays === null ? (
                                <span className="text-sm text-bay">Not available for this country</span>
                            ) : facts.holidays.length === 0 ? (
                                <span className="text-sm text-bay">None: shops and sights keep normal hours</span>
                            ) : (
                                <>
                                    <ul className="space-y-1">
                                        {facts.holidays.map((holiday) => (
                                            <li key={`${holiday.date}-${holiday.name}`} className="text-sm">
                                                <span className="font-bold">{formatDay(holiday.date, {weekday: 'short', month: 'short', day: 'numeric'})}</span>
                                                {' · '}{holiday.name}
                                            </li>
                                        ))}
                                    </ul>
                                    <span className="mt-1 block text-[13px] text-bay">Expect closures and bigger crowds</span>
                                </>
                            )}
                        </dd>
                    </div>
                </dl>
            )}
        </section>
    )
}
