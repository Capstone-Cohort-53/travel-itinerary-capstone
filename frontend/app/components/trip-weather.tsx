import {useEffect, useState} from "react";
import {findTripWeather, type WeatherResult} from "~/utils/weather";
import {LoadError} from "~/components/load-error";
import {DestinationNotFound} from "~/components/destination-not-found";
import {eyebrow} from "~/components/royal";
import {WeatherIcon} from "~/components/weather-icons";

/**
 * "The Royal Forecast" card on the trip itinerary: the weather for the trip's first week.
 * Loads in the browser after the page shows, so the page never waits for it.
 * When there's no weather, it says why: the place couldn't be found, or the weather service
 * is down (with Try again). It's only hidden for a trip that's already over.
 */
export function TripWeatherCard({destination, startDate, endDate}: { destination: string | null, startDate: Date, endDate: Date }) {
    const [result, setResult] = useState<WeatherResult | 'loading'>('loading')
    // bumped by Try again, to ask the weather service once more
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        let isCurrent = true
        setResult('loading')
        void findTripWeather(destination, new Date(startDate), new Date(endDate)).then((found) => {
            if (isCurrent) setResult(found)
        })
        return () => {
            isCurrent = false
        }
    }, [destination, new Date(startDate).getTime(), new Date(endDate).getTime(), attempt])

    // a finished trip has no weather to show: that's not an error, so the card just isn't there
    if (result !== 'loading' && result.status === 'over') return null
    const weather = result !== 'loading' && result.status === 'ok' ? result.weather : null

    return (
        <section aria-labelledby="royal-forecast" className="rounded-2xl border-[1.5px] border-navy bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="royal-forecast" className={eyebrow}>The Royal Forecast{destination ? ` · ${destination}` : ''}</h2>
                {weather && (
                    <p className="text-sm text-bay">
                        {weather.kind === 'forecast'
                            ? 'Forecast from Open-Meteo'
                            : 'Too far out to forecast: this is the weather on these dates last year'}
                    </p>
                )}
            </div>

            {result === 'loading' ? (
                <p role="status" className="mt-3 text-sm italic text-bay">Consulting the royal astronomers…</p>
            ) : result.status === 'not-found' ? (
                <DestinationNotFound destination={destination} what="the weather"/>
            ) : weather === null ? (
                <div className="mt-3">
                    <LoadError compact message="The weather service isn't answering right now, so there's no forecast to show."
                               onRetry={() => setAttempt(attempt + 1)}/>
                </div>
            ) : (
                // one tile per day; scrolls sideways on phones instead of squeezing
                <ul className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                    {weather.days.map((day) => (
                        <li key={day.date} className="min-w-[5.5rem] flex-1 rounded-xl border-[1.5px] border-navy bg-ivory px-3 py-2.5 text-center text-navy">
                            {/* CHANGED (restyle): day label 12px and summary 14px (were 10px and 12px), since Jost reads smaller */}
                            <p className="text-xs font-bold uppercase tracking-[0.14em] text-bay">
                                {new Date(`${day.date}T00:00:00Z`).toLocaleDateString('en-US', {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric'})}
                            </p>
                            {/* CHANGED: the drawn TripsQueen weather icon (was a system emoji) */}
                            <WeatherIcon name={day.icon} className="mx-auto mt-1.5 h-10 w-10"/>
                            <p className="mt-1 text-sm text-bay">{day.summary}</p>
                            <p className="mt-1 font-display text-lg font-extrabold leading-none">
                                {day.high}°<span className="text-sm font-semibold text-bay"> / {day.low}°</span>
                            </p>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}
