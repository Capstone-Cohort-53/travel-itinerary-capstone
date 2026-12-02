import {useState} from "react";
import {Gem} from "~/components/royal";

/**
 * "From the Royal Album": the landing page's photo carousel. CHANGED: it shows ONE photo at a time,
 * large, instead of a row of four (two on phones). Gold arrow buttons and a dot per photo step through
 * them, and the photos fade into each other.
 *
 * The photos are in public/album, resized to 1400 px wide (the originals were 2-8 MB each, far too heavy
 * for a landing page). To swap one, replace its file and update its caption, alt text, focus and credit here.
 * Each photo's credit (photographer and source page) shows under the dots while that photo is on screen.
 */

type AlbumPhoto = {
    src: string,
    /** the short label on the photo */
    caption: string,
    /** what the photo shows, for screen readers */
    alt: string,
    /** which part of the photo stays in view when the frame crops it ("x% y%"): keeps people in the picture */
    focus: string,
    /** who took it and where it came from (shown under the dots). Leave it out if the source isn't known */
    credit?: { name: string, site: 'Unsplash' | 'Pexels', url: string },
}

const PHOTOS: AlbumPhoto[] = [
    {src: '/album/wine-celebration.jpg', caption: 'Cheers!', alt: 'Friends raising glasses of sparkling wine together, seen from below against a blue sky', focus: '50% 50%',
     credit: {name: 'Quan Nguyen', site: 'Unsplash', url: 'https://unsplash.com/photos/people-holding-clear-glass-bottles-during-daytime-yDSe7sggb9Q'}},
    {src: '/album/girl-villas.jpg', caption: 'Villas by the sea', alt: 'A woman in a straw sun hat looks out over the colorful hillside villas of Positano, Italy, above a blue sea', focus: '60% 55%',
     credit: {name: 'Christopher Pap de Pestény', site: 'Unsplash', url: 'https://unsplash.com/photos/a-woman-standing-on-a-balcony-looking-at-the-ocean-3dIF0zSQoeI'}},
    {src: '/album/china-vibe.jpg', caption: 'Osaka nights', alt: 'A busy Osaka street at night lit by glowing restaurant signs, paper lanterns and ornate street lamps', focus: '50% 55%',
     credit: {name: 'Boris Dahm', site: 'Pexels', url: 'https://www.pexels.com/photo/31851458/'}},
    {src: '/album/hiker.jpg', caption: 'Trail days', alt: 'Two hikers with backpacks walking a trail toward snow-capped mountains', focus: '55% 55%',
     credit: {name: 'Toomas Tartes', site: 'Unsplash', url: 'https://unsplash.com/photos/hikers-on-trail-toward-mountain-peaks-Yizrl9N_eDA'}},
    {src: '/album/zion-sunset.jpg', caption: 'Canyon views', alt: 'A hiker in an orange jacket sits on a cliff edge photographing a deep canyon in warm golden light', focus: '40% 40%',
     credit: {name: 'Roy Serafin', site: 'Pexels', url: 'https://www.pexels.com/photo/person-hiking-at-sunrise-in-arizona-canyon-36844679/'}},
]

/** Round gold arrow button, like the design's. */
function ArrowButton({direction, onClick, className = ''}: { direction: 'previous' | 'next', onClick: () => void, className?: string }) {
    return (
        <button type="button" onClick={onClick} aria-label={direction === 'previous' ? 'Previous photo' : 'Next photo'}
                className={`${className} h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold text-navy shadow-[0_4px_0_var(--color-gold-dark)] transition hover:brightness-105 active:translate-y-[2px] active:shadow-[0_2px_0_var(--color-gold-dark)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 focus-visible:ring-offset-ivory sm:h-12 sm:w-12`}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d={direction === 'previous' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}/>
            </svg>
        </button>
    )
}

export function RoyalAlbum() {
    // the photo being shown; the arrows wrap around at both ends
    const [current, setCurrent] = useState(0)
    const count = PHOTOS.length
    const step = (by: number) => setCurrent((current + by + count) % count)

    return (
        <section aria-label="From the Royal Album: trip photos" className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-ruby">From the Royal Album</h2>
                <span aria-hidden="true" className="h-px flex-1 bg-gold"/>
                <Gem color="ruby" size={18}/>
            </div>

            {/* the frame: every photo is stacked in it, and only the current one is visible (a fade between them).
                Keeping them all in place means the next photo is already loaded when the user steps to it */}
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[18px] border-[3px] border-gold shadow-[0_10px_24px_rgba(3,17,54,0.25)] sm:aspect-[16/9]">
                {PHOTOS.map((photo, index) => (
                    <figure key={photo.src} aria-hidden={index !== current}
                            className={`absolute inset-0 m-0 transition-opacity duration-500 motion-reduce:transition-none ${index === current ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
                        <img src={photo.src} alt={photo.alt} loading={index === 0 ? 'eager' : 'lazy'}
                             style={{objectPosition: photo.focus}}
                             className="h-full w-full object-cover"/>
                        <figcaption className="absolute inset-x-2 bottom-3 flex justify-center">
                            <span className="rounded-full bg-ivory/95 px-3 py-1.5 text-center text-xs font-semibold text-navy sm:px-4 sm:text-sm">
                                {photo.caption}
                            </span>
                        </figcaption>
                    </figure>
                ))}

                {/* wider screens: the arrows sit on the photo's left and right edges; phones: under it, beside the dots */}
                <ArrowButton direction="previous" onClick={() => step(-1)} className="absolute left-3 top-1/2 z-10 hidden -translate-y-1/2 sm:flex"/>
                <ArrowButton direction="next" onClick={() => step(1)} className="absolute right-3 top-1/2 z-10 hidden -translate-y-1/2 sm:flex"/>
            </div>

            {/* tells screen readers which photo is showing when it changes */}
            <p className="sr-only" aria-live="polite">Photo {current + 1} of {count}: {PHOTOS[current].caption}</p>

            {/* one dot per photo; the current one is a longer gold pill */}
            <div className="flex items-center justify-center gap-1">
                <ArrowButton direction="previous" onClick={() => step(-1)} className="mr-2 flex sm:hidden"/>
                {PHOTOS.map((photo, index) => (
                    <button key={photo.src} type="button" onClick={() => setCurrent(index)}
                            aria-label={`Show photo ${index + 1}: ${photo.caption}`}
                            aria-pressed={index === current}
                            className="flex h-6 items-center justify-center px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-full">
                        <span aria-hidden="true" className={`block h-2.5 rounded-full transition-all ${index === current ? 'w-[26px] bg-gold' : 'w-2.5 bg-bay/40'}`}/>
                    </button>
                ))}
                <ArrowButton direction="next" onClick={() => step(1)} className="ml-2 flex sm:hidden"/>
            </div>

            {/* ADDED: the current photo's credit. min-h keeps the page from jumping on a photo that has none */}
            <p className="min-h-4 text-center text-[11px] text-bay">
                {PHOTOS[current].credit && (
                    <>Photo by {PHOTOS[current].credit.name} on <a href={PHOTOS[current].credit.url} target="_blank" rel="noreferrer" className="underline hover:text-navy">
                        {PHOTOS[current].credit.site}<span className="sr-only"> (opens in a new tab)</span></a></>
                )}
            </p>
        </section>
    )
}
