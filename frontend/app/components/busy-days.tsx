import {useState} from "react";
import {GoogleOAuthProvider, hasGrantedAllScopesGoogle, useGoogleLogin} from "@react-oauth/google";
import {outlineButton} from "~/components/royal";
import {BusyDaysError, FREEBUSY_SCOPE, fetchBusyDays} from "~/utils/google-busy-days";

/**
 * ADDED (busy days): a small card beside the trip calendar. "Show my busy days" opens Google's own
 * permission popup (free/busy only), then hands the busy days to the page so the calendar can mark them.
 * See utils/google-busy-days.ts for what is asked and what is kept (nothing is saved).
 */
type BusyDaysCardProps = {
    clientId: string;
    // the days found, or null to hide them again
    onChange: (days: string[] | null) => void;
    // how many busy days are showing right now (0 = none loaded)
    shownCount: number;
};

export function BusyDaysCard(props: BusyDaysCardProps) {
    // useGoogleLogin only works inside the provider, so the card's body is its own component
    return (
        <GoogleOAuthProvider clientId={props.clientId}>
            <BusyDaysBody {...props}/>
        </GoogleOAuthProvider>
    );
}

function BusyDaysBody({onChange, shownCount}: BusyDaysCardProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [loadedOnce, setLoadedOnce] = useState(false);

    const connect = useGoogleLogin({
        scope: FREEBUSY_SCOPE,
        onSuccess: async (tokenResponse) => {
            // Google lets people untick the calendar permission: check it was really given
            if (!hasGrantedAllScopesGoogle(tokenResponse, FREEBUSY_SCOPE)) {
                setMessage("The calendar permission wasn't given, so no busy days are shown.");
                return;
            }
            setIsLoading(true);
            setMessage(null);
            try {
                onChange(await fetchBusyDays(tokenResponse.access_token));
                setLoadedOnce(true);
            } catch (error) {
                setMessage(error instanceof BusyDaysError ? error.message : "Something went wrong. Please try again.");
            } finally {
                setIsLoading(false);
            }
        },
        onError: () => setMessage("Google sign in didn't finish. Please try again."),
        // closing Google's popup is not an error: nothing was shared
        onNonOAuthError: () => setMessage(null),
    });

    return (
        <div className="rounded-2xl border-[1.5px] border-navy bg-white p-4">
            <h2 className="font-display text-lg font-extrabold text-navy">Avoid your busy days</h2>
            <p className="mt-1 text-sm text-navy">
                See when you're busy on your Google Calendar. We only see <em>when</em> you're busy, never what for, and nothing is saved.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => connect()} disabled={isLoading} className={`${outlineButton} !px-4 !py-2.5 !text-xs`}>
                    {isLoading ? "Checking…" : loadedOnce ? "Refresh busy days" : "Show my busy days"}
                </button>
                {shownCount > 0 && (
                    <button type="button" onClick={() => onChange(null)} className={`${outlineButton} !px-4 !py-2.5 !text-xs`}>
                        Hide
                    </button>
                )}
            </div>

            {/* the result in words, for everyone */}
            <p role="status" className="mt-2 break-words text-sm font-medium text-navy">
                {message ?? (loadedOnce && shownCount === 0 ? "You're free for the next year. Nothing to show!" : "")}
            </p>
        </div>
    );
}
