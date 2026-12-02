/**
 * Finds a trip's destination on the map with Photon (photon.komoot.io, free, no key),
 * for the weather and "Know before you go" cards, so both always agree on where the trip is.
 *
 * Says WHY when it can't, so the cards can tell the user:
 * - 'not-found': Photon answered, but nothing matched (e.g. "test destination")
 * - 'unavailable': Photon couldn't be reached or answered with an error
 */

import {cityFirst} from "~/utils/place-search";

const PHOTON_URL = 'https://photon.komoot.io/api/'

// only places a trip can be "to" (the same kinds the activity form's place search uses), so a
// made-up destination like "test destination" isn't matched to some shop or street that happens to fit
const DESTINATION_LAYERS = ['city', 'locality', 'district', 'county', 'state', 'country']

export type Destination = { countryCode: string, lat: number, lng: number }

export type LocateResult =
    | { status: 'found', destination: Destination }
    | { status: 'not-found' }
    | { status: 'unavailable' }

export async function locateDestination(destination: string | null): Promise<LocateResult> {
    const place = destination?.trim()
    if (!place) return {status: 'not-found'}

    const query = new URLSearchParams({q: place, limit: '5', lang: 'en'})
    for (const layer of DESTINATION_LAYERS) query.append('layer', layer)

    let body: any
    try {
        const response = await fetch(`${PHOTON_URL}?${query}`, {signal: AbortSignal.timeout(10_000)})
        if (!response.ok) return {status: 'unavailable'}
        body = await response.json()
    } catch {
        return {status: 'unavailable'}
    }

    // a city before a same-named region it sits in ("quebec, canada" is the city, not the province); see cityFirst
    const feature = cityFirst(body?.features ?? []).find((f: any) => f?.properties?.countrycode && Array.isArray(f?.geometry?.coordinates))
    if (!feature) return {status: 'not-found'}
    const [lng, lat] = feature.geometry.coordinates
    return {status: 'found', destination: {countryCode: String(feature.properties.countrycode).toUpperCase(), lat, lng}}
}
