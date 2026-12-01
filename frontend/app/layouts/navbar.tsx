import {useState} from "react";
import {Form, Link, NavLink, Outlet} from "react-router"
import {FooterCap} from "~/layouts/footer"
import {getSession} from "~/utils/session.server"
import type {Route} from "./+types/navbar"
import {GoogleSignInButton} from "~/components/google-sign-in";
import {outlineButtonOnNavy, Wordmark} from "~/components/royal";

export async function loader({ request }: Route.LoaderArgs) {
    const cookie = request.headers.get("Cookie") ?? "";
    const session = await getSession(cookie);
    const googleClientId = process.env.GOOGLE_CLIENT_ID ?? null

    const profile = session.get("profile");
    const authorization = session.get("authorization");
    return { googleClientId, isLoggedIn: Boolean(profile && authorization) };
}

// the pages a signed-in user can jump to. A trip's itinerary and travelers are
// reached from My Trips and from the itinerary page itself, so they aren't here
const navLinks = [
    {to: '/my-trips', label: 'My Trips'},
    {to: '/create-trip', label: 'Create Trip'},
    {to: '/profile', label: 'My Profile'},
]

// white spaced-out capitals on navy; the current page's link is underlined in gold
function navLinkClasses() {
    return ({isActive}: { isActive: boolean }) =>
        `block rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-[0.18em] text-white hover:bg-white/10 ${
            isActive ? 'underline decoration-gold decoration-2 underline-offset-[10px]' : ''
        }`
}

// gold-outlined pill, like the design's Log out button
const logoutButtonClasses = `${outlineButtonOnNavy} !px-4 !py-2.5 !text-xs`

// the same gold-outlined pill as Log out; tighter letter spacing on phones so it fits beside the wordmark
const signInButtonClasses = `${logoutButtonClasses} whitespace-nowrap !tracking-[0.08em] sm:!tracking-[0.14em]`

export default function Nav (props : Route.ComponentProps) {
    const {googleClientId, isLoggedIn} = props.loaderData
    // whether the phone menu is open
    const [isMenuOpen, setIsMenuOpen] = useState(false)
    const closeMenu = () => setIsMenuOpen(false)

    // a full-height column, so the footer sits at the bottom of the window on short pages.
    // isolate: lets the pattern layer below sit behind the page content but in front of this navy fallback
    return <div className="isolate flex min-h-screen flex-col bg-navy">
        {/* page background: the navy and gold fleur-de-lis pattern, staying put while the page scrolls.
            A fixed layer instead of background-attachment: fixed, which iPhones ignore.
            The image is one exact repeat of the pattern (154 x 453 px), cut so it's a mirror image of itself, then tiled.
            Its width is a fraction of the screen (6 repeats across on phones, 8 on tablets, 12 on desktops),
            so a whole number of repeats fits edge to edge and the left side shows the same design as the right.
            The navbar and footer keep their own solid navy. */}
        <div aria-hidden="true"
             className="pointer-events-none fixed inset-0 -z-10 bg-navy bg-[url('/backgrounds/royal-pattern-tile.jpg')] bg-repeat bg-[position:0_0] bg-[length:calc(100%/6)_auto] sm:bg-[length:calc(100%/8)_auto] lg:bg-[length:calc(100%/12)_auto]"/>
        {/* sticky top-0: the navbar stays pinned to the top of the screen while the page scrolls.
            z-40 keeps it above the page's cards and photos, which scroll underneath it */}
        <header className="sticky top-0 z-40">
            {/* navy bar: wordmark on the left, links centered, Log out (or Google sign-in) on the right */}
            <nav className="bg-navy">
                <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center gap-4 px-4 py-3 sm:px-8 md:grid-cols-[1fr_auto_1fr]">
                    <div>
                        {/* the TripsQueen wordmark links home */}
                        <Link to="/" onClick={closeMenu} aria-label="TripsQueen home"
                              className="inline-block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                            <Wordmark/>
                        </Link>
                    </div>

                    {/* desktop links, centered in the bar; hidden on phones. The list is there even when
                        signed out (empty), so the sign-in button stays in the right-hand column */}
                    <ul className="hidden items-center gap-2 md:flex">
                        {isLoggedIn && navLinks.map((link) => (
                            <li key={link.label}>
                                <NavLink to={link.to} end className={navLinkClasses()}>{link.label}</NavLink>
                            </li>
                        ))}
                    </ul>

                    <div className="flex items-center justify-end gap-3">
                        {isLoggedIn ? (
                            // desktop Log out button; on phones it moves into the menu
                            <Form method="post" action="/api/sign-out" className="hidden md:block">
                                <button type="submit" className={logoutButtonClasses}>Log out</button>
                            </Form>
                        ) : (
                            googleClientId && (
                                <div className="flex flex-col items-end">
                                    <GoogleSignInButton clientId={googleClientId} className={signInButtonClasses}>
                                        {/* CHANGED: phones get the short "Sign in" (the full label ran off a 375px screen);
                                            from 640px up it says "Sign Up or Sign In". Signing in also creates the account,
                                            and the home page's "Join the court, free" says so for new people */}
                                        <span className="sm:hidden">Sign in</span>
                                        <span className="hidden sm:inline">Sign Up or Sign In</span>
                                    </GoogleSignInButton>
                                </div>
                            )
                        )}

                        {/* phones: round menu button, gold-outlined like Log out */}
                        {isLoggedIn && (
                            <button type="button"
                                    className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-gold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold md:hidden"
                                    aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
                                    aria-expanded={isMenuOpen}
                                    aria-controls="mobile-menu"
                                    onClick={() => setIsMenuOpen(!isMenuOpen)}>
                                {/* three-line "hamburger" icon */}
                                <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16"/>
                                </svg>
                            </button>
                        )}
                    </div>
                </div>

                {/* phone menu: drops down under the bar when the menu button is tapped */}
                {isLoggedIn && isMenuOpen && (
                    <div id="mobile-menu" className="border-t border-white/20 px-4 pb-4 md:hidden">
                        <ul className="flex flex-col gap-1 pt-2">
                            {navLinks.map((link) => (
                                <li key={link.label}>
                                    <NavLink to={link.to} end className={navLinkClasses()} onClick={closeMenu}>{link.label}</NavLink>
                                </li>
                            ))}
                        </ul>
                        <Form method="post" action="/api/sign-out" className="mt-3" onSubmit={closeMenu}>
                            <button type="submit" className={`${logoutButtonClasses} w-full`}>Log out</button>
                        </Form>
                    </div>
                )}
            </nav>

        </header>
        {/* the page grows to fill the space between the navbar and the footer;
            flex-col lets a page's root element use flex-1 to stretch its background down to the footer */}
        <div className="flex flex-1 flex-col">
            <Outlet/>
        </div>
        <FooterCap/>
    </div>
}
