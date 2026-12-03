import {useEffect, useState} from "react";
import {IoClose, IoShareOutline} from "react-icons/io5";
import {goldButton} from "~/components/royal";

/**
 * ADDED: "Add TripsQueen to your phone" banner, shown on the trip pages.
 *
 * - Android and desktop Chrome/Edge: the gold button opens the browser's install pop-up.
 *   (root.tsx catches the browser's "beforeinstallprompt" event early and keeps it on
 *   window.__tqInstallPrompt, because it can fire before this component loads.)
 * - iPhone/iPad: Apple doesn't let websites show an install pop-up, so the banner shows
 *   the two steps instead: Share, then Add to Home Screen.
 * - Hidden when the app is already installed, in browsers that can't install, and for
 *   30 days after someone closes it.
 */

// the browser's install event (not in TypeScript's built-in types yet)
type InstallPromptEvent = Event & { prompt: () => Promise<void>, userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

declare global {
    interface Window { __tqInstallPrompt?: InstallPromptEvent | null }
}

const DISMISSED_KEY = 'tq-install-dismissed'
const HIDE_FOR_MS = 30 * 24 * 60 * 60 * 1000

function isInstalledApp() {
    return window.matchMedia('(display-mode: standalone)').matches
        // iPhone's own flag for "opened from the home screen"
        || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function isIos() {
    // iPads report themselves as Macs, but Macs don't have touch screens
    return /iPhone|iPad|iPod/.test(navigator.userAgent)
        || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

function recentlyDismissed() {
    const dismissedAt = Number(localStorage.getItem(DISMISSED_KEY))
    return dismissedAt > 0 && Date.now() - dismissedAt < HIDE_FOR_MS
}

export function InstallBanner() {
    // null = hidden. Starts hidden so the server and the browser draw the same thing.
    const [mode, setMode] = useState<'prompt' | 'ios' | null>(null)

    useEffect(() => {
        if (isInstalledApp() || recentlyDismissed()) return

        if (isIos()) {
            setMode('ios')
            return
        }
        if (window.__tqInstallPrompt) setMode('prompt')

        // the install event may arrive after this page loads
        const onReady = () => setMode('prompt')
        // installed some other way (e.g. Chrome's menu): hide the banner
        const onInstalled = () => setMode(null)
        window.addEventListener('tq-install-ready', onReady)
        window.addEventListener('appinstalled', onInstalled)
        return () => {
            window.removeEventListener('tq-install-ready', onReady)
            window.removeEventListener('appinstalled', onInstalled)
        }
    }, [])

    async function install() {
        const promptEvent = window.__tqInstallPrompt
        if (!promptEvent) return
        await promptEvent.prompt()
        const {outcome} = await promptEvent.userChoice
        // the event only works once
        window.__tqInstallPrompt = null
        if (outcome === 'accepted') setMode(null)
    }

    function dismiss() {
        localStorage.setItem(DISMISSED_KEY, String(Date.now()))
        setMode(null)
    }

    if (mode === null) return null

    return (
        <aside aria-label="Add TripsQueen to your phone"
               className="relative mb-2 flex flex-col gap-4 rounded-2xl border-[1.5px] border-gold bg-ivory p-4 pr-11 text-navy shadow-card sm:flex-row sm:items-center sm:p-5 sm:pr-12">
            <img src="/icons/icon-192.png" alt="" aria-hidden="true" width={56} height={56}
                 className="h-14 w-14 shrink-0 rounded-xl"/>
            <div className="flex-1">
                <p className="font-display text-xl font-extrabold leading-tight">
                    Keep your trip <em className="italic text-ruby">in your pocket</em>
                </p>
                {mode === 'prompt' ? (
                    <p className="mt-1 text-sm text-bay">
                        Add TripsQueen to your home screen. Your trips and activities open in one tap, even with no signal.
                    </p>
                ) : (
                    <p className="mt-1 text-sm text-bay">
                        Tap <IoShareOutline aria-label="Share" className="inline h-4 w-4 -translate-y-0.5"/> <strong>Share</strong> at
                        the bottom of Safari, then <strong>Add to Home Screen</strong>. Your trips open in one tap, even with no signal.
                    </p>
                )}
            </div>
            {mode === 'prompt' && (
                <button type="button" onClick={install} className={`${goldButton} shrink-0 self-start sm:self-center`}>
                    Add to home screen
                </button>
            )}
            <button type="button" onClick={dismiss} aria-label="Close"
                    className="absolute right-2.5 top-2.5 rounded-full p-1.5 text-bay hover:bg-navy/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                <IoClose className="h-5 w-5"/>
            </button>
        </aside>
    )
}
