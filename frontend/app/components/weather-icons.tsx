import {useId} from "react";

/**
 * TripsQueen weather icons, drawn as inline SVG from the design canvas ("14 · Weather icons as code").
 * They replace the system emoji (☀️ 🌧️ …), which look different on every phone and computer:
 * these are a few lines of vector code the browser draws, so they look the same everywhere and
 * stay sharp at any size. Gold sun and moon, lavender-white clouds, Royal Indigo rain and wind.
 *
 * Use: <WeatherIcon name="partly-cloudy" className="h-10 w-10"/>
 * The icon is decorative (aria-hidden); put the words ("Partly cloudy") next to it.
 */

export type WeatherIconName =
    | 'sunny' | 'partly-cloudy' | 'cloudy' | 'rain' | 'thunderstorm'
    | 'snow' | 'fog' | 'windy' | 'clear-night' | 'sunset'

// the palette: Royal Gold, Royal Indigo, Midnight Navy, Royal Ruby, plus the cloud lavenders
const GOLD = '#D4AF37'
const GOLD_LIGHT = '#F8E7A1'
const GOLD_DARK = '#B8860B'
const INDIGO = '#434A90'
const INDIGO_LIGHT = '#8E93C9'
const NAVY = '#031136'
const RUBY = '#9B111E'
const CLOUD_TOP = '#FFFFFF'
const CLOUD_BOTTOM = '#D9DBF1'
const CLOUD_EDGE = '#B9BCE0'

// a cloud about 51 wide and 37 tall, sitting in the 64×64 box; move and shrink it with a transform
const CLOUD = 'M18 46h30a10 10 0 0 0 1-20 14 14 0 0 0-27-3 11 11 0 0 0-4 23z'
// a sun ray pointing up from the center (32,32); rotated for the other seven
const LONG_RAY = 'M32 3l3.2 10h-6.4z'
const SHORT_RAY = 'M32 7l2.6 7.5h-5.2z'
// a raindrop centered on 0,0
const DROP = 'M0-5.5C2.2-2.4 3.6-.4 3.6 1.6a3.6 3.6 0 0 1-7.2 0C-3.6-.4-2.2-2.4 0-5.5z'
// a four-pointed sparkle centered on 0,0, 12 across
const SPARKLE = 'M0-6C.45-2.3 2.3-.45 6 0 2.3.45.45 2.3 0 6-.45 2.3-2.3.45-6 0-2.3-.45-.45-2.3 0-6z'

/** One gradient id prefix per icon on the page, the same on server and browser. */
function useGradientIds() {
    const id = useId().replace(/:/g, '')
    return {
        sun: `${id}-sun`, cloud: `${id}-cloud`, storm: `${id}-storm`,
        indigo: `${id}-indigo`, ruby: `${id}-ruby`,
    }
}

function Gradients({ids}: { ids: ReturnType<typeof useGradientIds> }) {
    return (
        <defs>
            {/* a gold ball lit from the top left */}
            <radialGradient id={ids.sun} cx="35%" cy="30%" r="75%">
                <stop offset="0" stopColor={GOLD_LIGHT}/>
                <stop offset="0.55" stopColor={GOLD}/>
                <stop offset="1" stopColor={GOLD_DARK}/>
            </radialGradient>
            <linearGradient id={ids.cloud} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={CLOUD_TOP}/>
                <stop offset="1" stopColor={CLOUD_BOTTOM}/>
            </linearGradient>
            <linearGradient id={ids.storm} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#6A71B8"/>
                <stop offset="0.6" stopColor={INDIGO}/>
                <stop offset="1" stopColor={NAVY}/>
            </linearGradient>
            {/* measured across the whole icon: a gradient sized to a perfectly flat line would draw nothing */}
            <linearGradient id={ids.indigo} gradientUnits="userSpaceOnUse" x1="4" y1="0" x2="60" y2="0">
                <stop offset="0" stopColor={INDIGO_LIGHT}/>
                <stop offset="1" stopColor={INDIGO}/>
            </linearGradient>
            <linearGradient id={ids.ruby} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#C8323F"/>
                <stop offset="1" stopColor={RUBY}/>
            </linearGradient>
        </defs>
    )
}

function Sun({fill}: { fill: string }) {
    return (
        <g>
            {[0, 90, 180, 270].map((angle) => <path key={angle} d={LONG_RAY} fill={GOLD} transform={`rotate(${angle} 32 32)`}/>)}
            {[45, 135, 225, 315].map((angle) => <path key={angle} d={SHORT_RAY} fill={GOLD} transform={`rotate(${angle} 32 32)`}/>)}
            <circle cx="32" cy="32" r="13" fill={fill} stroke={GOLD_DARK} strokeWidth="0.8"/>
        </g>
    )
}

function Cloud({fill, transform, edge = CLOUD_EDGE}: { fill: string, transform?: string, edge?: string }) {
    return <path d={CLOUD} fill={fill} stroke={edge} strokeWidth="1.2" strokeLinejoin="round" transform={transform}/>
}

function Snowflake({x, y}: { x: number, y: number }) {
    return (
        <g transform={`translate(${x} ${y})`} stroke={INDIGO} strokeWidth="1.3" strokeLinecap="round">
            <path d="M0-4.5V4.5M-3.9-2.25 3.9 2.25M-3.9 2.25 3.9-2.25"/>
        </g>
    )
}

/** One weather icon; size it with className (e.g. "h-10 w-10") or `size`. */
export function WeatherIcon({name, size, className = ''}: { name: WeatherIconName, size?: number, className?: string }) {
    const ids = useGradientIds()
    const sun = `url(#${ids.sun})`
    const cloud = `url(#${ids.cloud})`

    let art
    switch (name) {
        case 'sunny':
            art = <Sun fill={sun}/>
            break
        case 'partly-cloudy':
            art = <>
                <g transform="translate(-4 -6) scale(0.75)"><Sun fill={sun}/></g>
                <Cloud fill={cloud} transform="translate(12 16) scale(0.8)"/>
            </>
            break
        case 'cloudy':
            art = <>
                {/* a paler cloud behind, a little up and to the left */}
                <Cloud fill={CLOUD_BOTTOM} transform="translate(-3 4) scale(0.7)"/>
                <Cloud fill={cloud} transform="translate(8 10) scale(0.85)"/>
            </>
            break
        case 'rain':
            art = <>
                <Cloud fill={cloud} transform="translate(5 -4) scale(0.85)"/>
                {[[20, 50], [32, 54], [44, 50]].map(([x, y]) => <path key={x} d={DROP} fill={INDIGO} transform={`translate(${x} ${y})`}/>)}
            </>
            break
        case 'thunderstorm':
            art = <>
                <Cloud fill={`url(#${ids.storm})`} edge={NAVY} transform="translate(5 -6) scale(0.85)"/>
                <path d="M35 34l-9 13h6.5l-4.5 13 12-16h-6.5l4.5-10z" fill={GOLD} stroke={GOLD_DARK} strokeWidth="0.8" strokeLinejoin="round"/>
            </>
            break
        case 'snow':
            art = <>
                <Cloud fill={cloud} transform="translate(5 -4) scale(0.85)"/>
                {[[19, 50], [32, 54], [45, 50]].map(([x, y]) => <Snowflake key={x} x={x} y={y}/>)}
            </>
            break
        case 'fog':
            art = <>
                <Cloud fill={cloud} transform="translate(9 -2) scale(0.72)"/>
                <g stroke={`url(#${ids.indigo})`} strokeWidth="3.2" strokeLinecap="round" fill="none">
                    <path d="M12 41h40"/><path d="M8 48h34"/><path d="M18 55h28"/>
                </g>
            </>
            break
        case 'windy':
            art = (
                <g stroke={`url(#${ids.indigo})`} strokeWidth="4" strokeLinecap="round" fill="none">
                    <path d="M6 24h34a8 8 0 1 0-8-8"/>
                    <path d="M6 34h44a8 8 0 1 1-8 8"/>
                    <path d="M10 44h20"/>
                </g>
            )
            break
        case 'clear-night':
            art = <>
                {/* a crescent moon, cut from a big circle by a smaller one */}
                <path d="M36 9a23 23 0 1 0 18 34A19 19 0 0 1 36 9z" fill={sun} stroke={GOLD_DARK} strokeWidth="0.8"/>
                <path d={SPARKLE} fill={INDIGO} transform="translate(50 12) scale(0.9)"/>
                <path d={SPARKLE} fill={INDIGO} transform="translate(56 25) scale(0.55)"/>
            </>
            break
        case 'sunset':
            art = <>
                {/* rays fanning up from behind the horizon */}
                {[-60, -30, 0, 30, 60].map((angle) => <path key={angle} d={SHORT_RAY} fill={GOLD} transform={`translate(0 6) rotate(${angle} 32 32)`}/>)}
                {/* the half sun sitting on a ruby horizon */}
                <path d="M18 38a14 14 0 0 1 28 0z" fill={sun} stroke={GOLD_DARK} strokeWidth="0.8"/>
                <rect x="6" y="38" width="52" height="4.5" rx="2.25" fill={`url(#${ids.ruby})`}/>
                <g stroke={`url(#${ids.indigo})`} strokeWidth="2.6" strokeLinecap="round">
                    <path d="M18 49h28"/><path d="M26 55h12"/>
                </g>
            </>
            break
    }

    return (
        <svg aria-hidden="true" focusable="false" viewBox="0 0 64 64" width={size} height={size}
             className={`inline-block shrink-0 overflow-visible ${className}`}>
            <Gradients ids={ids}/>
            {art}
        </svg>
    )
}
