import {Link} from "react-router"
import {Signature} from "~/components/royal"

// navy footer that matches the navbar: the TripsQueen signature, tagline and copyright line
export function FooterCap () {

    return(
    // sticky bottom-0: the footer stays pinned to the bottom of the screen while the page scrolls
    // (z-40, above the page's cards). Because it's pinned, it's kept to one short row, even on phones,
    // so it doesn't cover much of the screen (it used to stack the signature above the text, ~130px tall)
    <footer className="sticky bottom-0 z-40">
        <div className="border-t border-bay bg-navy">
            <div className="mx-auto flex max-w-6xl flex-row items-center justify-center gap-3 px-4 py-2 text-left sm:justify-start sm:gap-6 sm:px-8 sm:py-3">
                {/* the signature links home, like the navbar's wordmark */}
                <Link to="/" aria-label="TripsQueen home" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                    <Signature/>
                </Link>
                <div>
                    <p className="font-display text-sm italic leading-tight text-white sm:text-lg">Share your trips easily.</p>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-lilac">© {new Date().getFullYear()} TripsQueen</p>
                </div>
            </div>
        </div>
    </footer>
    )

}
