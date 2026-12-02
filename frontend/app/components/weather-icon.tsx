// ADDED: the Queen Trips weather icons (from the brand library's "Weather icons as code").
// The ten icons live in one SVG sprite, app/assets/qt-weather-sprite.svg, put on the page once
// by <WeatherSprite/> in root.tsx. Each icon is then a tiny <svg><use href="#qt-…"/></svg>,
// drawn by the browser, so it stays sharp at any size and scales with the text like an emoji.
import sprite from "~/assets/qt-weather-sprite.svg?raw";

export type WeatherIconName =
    | 'sunny' | 'partly-cloudy' | 'cloudy' | 'rain' | 'thunderstorm'
    | 'snow' | 'fog' | 'windy' | 'clear-night' | 'sunset'

/**
 * The sprite itself, once, at the top of <body>. It takes no space: it is 0 x 0 and out of the flow.
 * (Not display:none: browsers then skip the gradients the icons are painted with.)
 */
export function WeatherSprite() {
    return <div aria-hidden="true" className="absolute h-0 w-0 overflow-hidden" dangerouslySetInnerHTML={{__html: sprite}}/>
}

/**
 * One weather icon. Sized like text (1.5em, sitting on the baseline like an emoji) unless `size` is given.
 * Hidden from screen readers unless `title` is given, so the word beside it ("Sunny") does the talking.
 */
export function WeatherIcon({name, size, title, className = ''}: {
    name: WeatherIconName, size?: number, title?: string, className?: string,
}) {
    const dimension = size ?? '1.5em'
    return (
        <svg width={dimension} height={dimension} viewBox="0 0 64 64"
             className={`inline-block shrink-0 align-[-0.35em] ${className}`}
             role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
            <use href={`#qt-${name}`}/>
        </svg>
    )
}
