import {useId, type ReactNode} from "react";
import {Link} from "react-router";

/**
 * TripsQueen · Royal Decree: the shared pieces every page is built from, so the
 * look stays the same everywhere. From the team's design canvas, page
 * "TripsQueen · Royal Decree (all screens)".
 *
 * - Parchment: the framed cream page with crowns and gems in the corners
 * - WaxSeal: the gold seal used for a page's one big action ("Decree a new trip")
 * - Crown, Gem: the icons used in corners, headings and dividers
 * - Wordmark: the crown-compass logo and TRIPS ✦ QUEEN in Jost (navbar), or the script signature with the crown (footer)
 * - class strings for buttons, labels and chips, for use on plain elements:
 *   <button className={goldButton}>, <Link className={outlineButton}>, …
 *
 * These only change how things look: put them around the existing forms and
 * buttons without changing what those do.
 */


// ── buttons, labels and chips ──

const buttonBase = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-[13px] font-bold uppercase tracking-[0.14em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

/** The main action: gold pill with a pressed edge. One per section, at most. */
export const goldButton = `${buttonBase} bg-gold text-navy shadow-[0_4px_0_var(--color-gold-dark)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_2px_0_var(--color-gold-dark)] focus-visible:ring-navy focus-visible:ring-offset-ivory`

/** ADDED (restyle): a secondary action that needs more weight than an outline: Royal Indigo with white text. */
export const indigoButton = `${buttonBase} bg-bay text-white hover:brightness-110 focus-visible:ring-gold focus-visible:ring-offset-ivory`

/** A second action beside a gold one, on ivory: navy outline. */
export const outlineButton = `${buttonBase} border-[1.5px] border-navy bg-transparent text-navy hover:bg-navy/5 focus-visible:ring-gold focus-visible:ring-offset-ivory`

/** A second action on the navy background (navbar, footer): CHANGED (restyle) to a gold outline (was lilac). */
export const outlineButtonOnNavy = `${buttonBase} border-[1.5px] border-gold bg-transparent text-white hover:bg-white/10 focus-visible:ring-gold focus-visible:ring-offset-navy`

/** A destructive action (delete, remove): CHANGED (restyle) to Royal Ruby with white text, per the style guide (was a red outline). */
export const dangerButton = `${buttonBase} bg-ruby text-white hover:brightness-110 focus-visible:ring-ruby focus-visible:ring-offset-ivory`

/** The small spaced-out capitals above a heading: "WELCOME BACK, YOUR MAJESTY". */
export const eyebrow = 'text-xs font-bold uppercase tracking-[0.18em] text-bay'

/** A big Playfair headline; wrap the words to emphasize in <em className={emphasis}>. */
export const headline = 'font-display font-extrabold leading-[1.02] text-navy'

/** Italic emphasis inside a headline ("Your kingdom awaits, *Ana.*"). CHANGED (restyle): Royal Ruby (was watermelon pink), which also reads at small sizes. */
export const emphasis = 'italic text-ruby'

/** A small pill tag. CHANGED (restyle): Royal Indigo with white text by default (was lilac).
 *  For another color, override both: `${chip} bg-gold! text-navy!` or `${chip} bg-ruby!`. */
export const chip = 'inline-flex items-center rounded-full bg-bay px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white'

/** A plain card inside a parchment page. */
// CHANGED (restyle): adds the soft navy card shadow from the style guide
export const card = 'rounded-2xl border-[1.5px] border-navy bg-ivory p-5 shadow-card'

/** Form labels: small spaced-out capitals in Blue Bay, like the design. The wording stays plain so the forms are easy to use. */
export const label = 'mb-1.5 block text-[11px] font-bold uppercase tracking-[0.16em] text-bay'

/** Text boxes, selects and text areas on parchment. */
export const input = 'block w-full rounded-xl border-[1.5px] border-navy bg-white px-3.5 py-2.5 text-navy placeholder:text-[#6b6f8f] focus:border-navy focus:outline-none focus:ring-2 focus:ring-gold'


// ── icons ──

/**
 * The TripsQueen crown (CHANGED: now the crown-compass logo image, public/crown.png):
 * gold fleur-de-lis crown with a ruby compass star. The image has no background, so it sits on
 * whatever is behind it. It is wider than tall (500 x 310), so `size` sets about the height the
 * old square crown had and the width grows to fit.
 * `outline` is kept so existing callers don't change; the image doesn't need it.
 */
const CROWN_RATIO = 500 / 310

export function Crown({size = 30, className = ''}: { size?: number, outline?: string, className?: string }) {
    const height = Math.round(size * 0.875)
    return (
        <img src="/crown.png" alt="" aria-hidden="true" width={Math.round(height * CROWN_RATIO)} height={height}
             className={`inline-block shrink-0 object-contain ${className}`}/>
    )
}

// CHANGED (restyle): ruby, gold and sapphire (indigo), the approved palette (was pink, lilac and sapphire)
const GEM_COLORS = {ruby: '#9B111E', gold: '#D4AF37', sapphire: '#434A90'}

/** A faceted gemstone: ruby, gold or sapphire. */
export function Gem({color = 'ruby', size = 28, outline = '#031136', className}: {
    color?: keyof typeof GEM_COLORS, size?: number, outline?: string, className?: string,
}) {
    return (
        <svg aria-hidden="true" width={size} height={size * 0.875} viewBox="0 0 32 28" className={className}>
            <path d="M8 2h16l6 8-14 17L2 10z" fill={GEM_COLORS[color]} stroke={outline} strokeWidth="1.6" strokeLinejoin="round"/>
            <path d="M2 10h28M8 2l3 8 5-8 5 8 3-8M11 10l5 17 5-17" fill="none" stroke={outline} strokeWidth="1.1" strokeLinejoin="round"/>
            <path d="M8 2l3 8H2z" fill="#ffffff" opacity="0.55"/>
            <path d="M16 2l-5 8h10z" fill="#ffffff" opacity="0.3"/>
        </svg>
    )
}

/** A thin gold rule with a ruby gem in the middle, between sections. CHANGED (restyle): was lilac. */
export function GemDivider({color = 'ruby'}: { color?: keyof typeof GEM_COLORS }) {
    return (
        <div aria-hidden="true" className="flex items-center gap-3">
            <span className="h-px flex-1 bg-gold"/>
            <Gem color={color} size={20}/>
            <span className="h-px flex-1 bg-gold"/>
        </div>
    )
}


// ── the brand ──

/** A four-pointed sparkle, the star between TRIPS and QUEEN in the wordmark. */
export function Sparkle({size = 14, className = ''}: { size?: number, className?: string }) {
    return (
        <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={className}>
            <path d="M12 0C12.9 7.4 16.6 11.1 24 12C16.6 12.9 12.9 16.6 12 24C11.1 16.6 7.4 12.9 0 12C7.4 11.1 11.1 7.4 12 0Z" fill="currentColor"/>
        </svg>
    )
}

/** TRIPS ✦ QUEEN, for the navy navbar. CHANGED (restyle): the design's "sans fallback · Jost" lockup,
 *  Jost medium in widely spaced capitals with a gold sparkle in the middle, after the crown-compass logo (was bold TRIPSQUEEN). */
export function Wordmark({className = ''}: { className?: string }) {
    return (
        <span className={`inline-flex items-center whitespace-nowrap font-sans text-lg font-medium uppercase leading-none tracking-[0.3em] text-white sm:text-[22px] ${className}`}>
            {/* the crown-compass logo (public/crown.png) in front of the name */}
            <Crown size={40} className="mr-3"/>
            TRIPS
            {/* the S already carries 0.3em of letter-spacing after it, so the left margin is smaller to keep the sparkle centered */}
            <Sparkle className="ml-[0.15em] mr-[0.45em] h-[0.7em] w-[0.7em] text-gold"/>
            {/* -mr: the last letter's tracking would otherwise leave extra space on the right */}
            <span className="-mr-[0.3em]">QUEEN</span>
        </span>
    )
}

/** The "TripsQueen" signature in Pinyon Script with the crown-compass logo, for the footer.
 *  CHANGED: the same crown as the navbar wordmark (was a gem). */
export function Signature({className = ''}: { className?: string }) {
    return (
        <span className={`inline-flex items-center gap-2 font-script text-[26px] leading-none text-white ${className}`}>
            <Crown size={32}/>
            TripsQueen
        </span>
    )
}


// ── the framed parchment page ──

/**
 * A pointed wooden cap on the end of a scroll's rod, with one thin gold ring.
 * Wood, not gold: the page background is full of gold ornaments, and gold caps got lost in it.
 * Drawn pointing left; `flip` points it right.
 */
function ScrollFinial({flip = false}: { flip?: boolean }) {
    // gradient ids must be unique on the page, and the same on server and browser
    const id = useId().replace(/:/g, '')
    return (
        <svg viewBox="0 0 26 40" className={`h-full w-auto shrink-0 ${flip ? '-scale-x-100' : ''}`}>
            <defs>
                {/* the same browns as the rod (scroll-rod in app.css), lit from above */}
                <linearGradient id={`fw${id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#a06a3c"/>
                    <stop offset=".45" stopColor="#5c351a"/>
                    <stop offset="1" stopColor="#2e190b"/>
                </linearGradient>
                <linearGradient id={`fg${id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#f9e79a"/>
                    <stop offset=".5" stopColor="#d4af37"/>
                    <stop offset="1" stopColor="#7d6114"/>
                </linearGradient>
            </defs>
            {/* the point, a thin gold ring, then the band that holds the rod.
                The dark outline separates the cap from the patterned background */}
            <path d="M0 20 11 9v22z" fill={`url(#fw${id})`} stroke="#1a0d05" strokeWidth="1"/>
            <rect x="11" y="7" width="3.5" height="26" rx="1.6" fill={`url(#fg${id})`} stroke="#1a0d05" strokeWidth="1"/>
            <rect x="14.5" y="10" width="11.5" height="20" rx="1.5" fill={`url(#fw${id})`} stroke="#1a0d05" strokeWidth="1"/>
        </svg>
    )
}

/** One rolled end of the scroll: wooden cap, rod, the rolled paper, rod, wooden cap. */
function ScrollRoll({position}: { position: 'top' | 'bottom' }) {
    return (
        <div aria-hidden="true"
             className={`scroll-roll pointer-events-none absolute -left-[22px] -right-[22px] z-[2] flex h-[34px] items-center sm:-left-[30px] sm:-right-[30px] sm:h-[40px] ${position === 'top' ? '-top-[17px] sm:-top-[20px]' : '-bottom-[17px] sm:-bottom-[20px]'}`}>
            <ScrollFinial/>
            <span className="scroll-rod"/>
            <span className="scroll-cylinder"/>
            <span className="scroll-rod"/>
            <ScrollFinial flip/>
        </div>
    )
}

/** A gold filigree ornament for the scroll's corners. Drawn for the top-left; CSS flips it for the others. */
function CornerFiligree({className}: { className: string }) {
    const curls = (
        <>
            <path d="M5 54V13Q5 5 13 5h41"/>
            <path d="M15 5c16 0 26 6 26 14 0 6-6 8-10 4-3-3 0-7 3-5"/>
            <path d="M5 15c0 16 6 26 14 26 6 0 8-6 4-10-3-3-7 0-5 3"/>
            <path d="M12 12c10 2 16 8 14 14"/>
            <path d="M12 12c2 10 8 16 14 14"/>
        </>
    )
    return (
        <svg aria-hidden="true" viewBox="0 0 60 60" fill="none" strokeLinecap="round"
             className={`pointer-events-none absolute z-[1] size-[34px] sm:size-[46px] ${className}`}>
            {/* a darker gold underneath gives the curls an edge, like the raised metal in the design */}
            <g stroke="#7d6114" strokeWidth="5">{curls}</g>
            <g stroke="#e4c25a" strokeWidth="2.6">{curls}</g>
            <circle cx="12" cy="12" r="3.6" fill="#d4af37" stroke="#7d6114" strokeWidth="1.2"/>
        </svg>
    )
}

/**
 * The page every screen sits on, drawn as an unrolled scroll: tan parchment with torn,
 * browned side edges, a rolled end with gold caps across the top and the bottom, and a
 * gold filigree in each corner. The paper and its edges are styled in app.css (scroll-*).
 * `compact` trims the padding for phones and side panels.
 */
export function Parchment({children, compact = false, className = '', as: Tag = 'div'}: {
    children: ReactNode, compact?: boolean, className?: string, as?: 'div' | 'section' | 'article',
}) {
    return (
        // my-6: room for the rolls, which stick out above and below the paper.
        // pt/pb: the rolls cover the paper's top and bottom edge, so the text starts below them
        <Tag className={`relative my-6 p-2.5 pt-8 pb-8 text-navy sm:my-7 sm:p-4 sm:pt-10 sm:pb-10 ${className}`}>
            {/* the paper sits in its own layer: its torn edges are a mask, which would also cut off the rolls */}
            <span aria-hidden="true" className="scroll-shadow absolute inset-0">
                <span className="scroll-paper absolute inset-0"/>
            </span>
            <ScrollRoll position="top"/>
            <ScrollRoll position="bottom"/>
            {/* the corners sit just under the rolls; the text's padding keeps it clear of them */}
            <CornerFiligree className="left-2 top-[22px] sm:left-3 sm:top-[24px]"/>
            <CornerFiligree className="right-2 top-[22px] -scale-x-100 sm:right-3 sm:top-[24px]"/>
            <CornerFiligree className="bottom-[22px] left-2 -scale-y-100 sm:bottom-[24px] sm:left-3"/>
            <CornerFiligree className="bottom-[22px] right-2 -scale-100 sm:bottom-[24px] sm:right-3"/>
            <div className={`relative z-[1] ${compact ? 'px-5 py-8 sm:px-8' : 'px-5 py-10 sm:px-10 sm:py-12 lg:px-14'}`}>
                {children}
            </div>
        </Tag>
    )
}

/**
 * The navy page behind the parchment: a centered column with room around it.
 * Most pages are: <RoyalPage><Parchment>…</Parchment></RoyalPage>.
 */
export function RoyalPage({children, width = 'max-w-6xl'}: { children: ReactNode, width?: string }) {
    return (
        // phones: px-6 / pt-6 (was px-3 / pt-4) so more of the fleur-de-lis page background shows around the card
        <main className={`mx-auto w-full ${width} px-6 pb-14 pt-6 sm:px-8`}>
            {children}
        </main>
    )
}


// ── the wax seal ──

// the seal's melted, uneven edge (from the design's seal study)
const SEAL_EDGE = 'M112.2 54.6Q114.0 60.0 114.7 65.9Q115.4 71.8 110.6 76.1Q105.7 80.4 104.2 85.7Q102.6 91.0 99.1 95.3Q95.6 99.6 90.9 102.5Q86.2 105.4 81.8 109.5Q77.4 113.6 71.6 114.5Q65.8 115.4 60.1 114.3Q54.4 113.1 48.5 113.3Q42.6 113.5 38.2 109.5Q33.7 105.5 29.0 102.6Q24.3 99.6 20.8 95.3Q17.3 91.1 15.8 85.7Q14.4 80.3 9.6 76.0Q4.8 71.7 5.3 65.9Q5.7 60.0 8.5 54.8Q11.3 49.6 11.0 43.8Q10.7 38.0 14.2 33.7Q17.8 29.3 19.1 22.7Q20.5 16.1 25.6 12.8Q30.8 9.4 37.8 11.5Q44.9 13.5 49.7 10.4Q54.4 7.2 60.1 5.9Q65.8 4.6 70.9 7.7Q76.0 10.8 81.5 12.0Q87.1 13.1 91.6 16.5Q96.2 19.8 99.0 24.7Q101.8 29.6 107.1 33.1Q112.4 36.7 111.4 43.0Q110.4 49.3 112.2 54.6Z'

/**
 * The gold wax seal artwork, as in the design's "crown compass" seal: an uneven melted edge,
 * a thick raised rim, a smooth center with a stitched ring, and the crown-compass logo above the words.
 */
function SealArt() {
    // gradient ids must be unique on the page, and the same on server and browser
    const id = useId().replace(/:/g, '')
    return (
        <svg aria-hidden="true" viewBox="0 0 120 120" className="absolute inset-0 h-full w-full overflow-visible">
            <defs>
                {/* the wax: lit from the top left */}
                <radialGradient id={`${id}-wax`} cx="36%" cy="30%" r="80%">
                    <stop offset="0" stopColor="#fbe9a0"/><stop offset="0.45" stopColor="#e0b93f"/><stop offset="1" stopColor="#8a6a12"/>
                </radialGradient>
                {/* the raised rim: light on top, shadowed underneath */}
                <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fff1b8"/><stop offset="0.5" stopColor="#d9b13a"/><stop offset="1" stopColor="#7d6010"/>
                </linearGradient>
                {/* the pressed center: shadowed on top, light underneath, so it sits below the rim */}
                <radialGradient id={`${id}-center`} cx="50%" cy="58%" r="62%">
                    <stop offset="0" stopColor="#f6dc80"/><stop offset="0.7" stopColor="#e2bd48"/><stop offset="1" stopColor="#b8901f"/>
                </radialGradient>
            </defs>
            {/* melted edge and its shadow */}
            <path d={SEAL_EDGE} fill="#6f540c" transform="translate(1.5 3)" opacity="0.5"/>
            <path d={SEAL_EDGE} fill={`url(#${id}-wax)`}/>
            {/* raised rim */}
            <circle cx="60" cy="60" r="44" fill={`url(#${id}-rim)`}/>
            <circle cx="60" cy="60" r="44" fill="none" stroke="#7d6010" strokeWidth="0.8" opacity="0.6"/>
            {/* pressed center and its stitched ring */}
            <circle cx="60" cy="60" r="38.5" fill={`url(#${id}-center)`}/>
            <circle cx="60" cy="60" r="38.5" fill="none" stroke="#8a6a12" strokeWidth="1.2" opacity="0.55"/>
            <circle cx="60" cy="60" r="35" fill="none" stroke="#8a6a12" strokeWidth="0.8" strokeDasharray="1.4 2.2" opacity="0.75"/>
            {/* CHANGED: the crown-compass logo image (public/crown.png), 26 wide, inside the stitched ring (r 35), clear of the dots.
                A thin dark shadow keeps the gold crown from blending into the gold wax */}
            <image href="/crown.png" x="47" y="28.5" width="26" height="16.1" preserveAspectRatio="xMidYMid meet"
                   style={{filter: 'drop-shadow(0 0.5px 0.5px rgba(60, 40, 0, 0.75))'}}/>
            {/* a soft shine on the top-left of the rim */}
            <path d="M28 44a34 34 0 0 1 20-20" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.35"/>
        </svg>
    )
}

const sealClasses = 'group relative flex shrink-0 items-center justify-center rounded-full drop-shadow-[0_10px_14px_rgba(3,17,54,0.35)] transition hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/60 disabled:cursor-not-allowed disabled:opacity-60'
// the words: navy Great Vibes script, as in the design, set below the crown.
// [font-size-adjust:none]: the seal's words keep their size so they still fit inside the circle (ADDED, restyle)
const sealText = '[font-size-adjust:none] relative block text-center font-seal leading-[0.9] text-navy [text-shadow:0_1px_0_#fff6d6]'
const SEAL_SIZES = {small: 'h-[104px] w-[104px] text-[12.5px] [&>span]:mt-[16px]', large: 'h-[150px] w-[150px] text-[18px] [&>span]:mt-[24px]'}

/**
 * The gold wax seal as a link, for a page's one big action, e.g.
 * <WaxSealLink to="/create-trip">Decree<br/>a new<br/>trip</WaxSealLink>.
 * Keep the words short: they sit in the middle of the seal.
 */
export function WaxSealLink({to, children, size = 'large'}: { to: string, children: ReactNode, size?: keyof typeof SEAL_SIZES }) {
    return (
        <Link to={to} className={`${sealClasses} ${SEAL_SIZES[size]}`}>
            <SealArt/>
            <span className={sealText}>{children}</span>
        </Link>
    )
}

/**
 * The gold wax seal as a button, e.g. a form's submit button. Takes the same
 * props as <button>, so it can replace one without changing what it does.
 */
export function WaxSealButton({children, size = 'large', className = '', ...buttonProps}: {
    children: ReactNode, size?: keyof typeof SEAL_SIZES,
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
        <button {...buttonProps} className={`${sealClasses} ${SEAL_SIZES[size]} ${className}`}>
            <SealArt/>
            <span className={sealText}>{children}</span>
        </button>
    )
}
