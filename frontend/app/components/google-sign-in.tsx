import { useState, type ReactNode } from "react";
import { useFetcher } from "react-router";
import { GoogleOAuthProvider, useGoogleLogin, type TokenResponse } from "@react-oauth/google";
import type { action } from "~/routes/api/sign-in/sign-in"
import type { FormActionResponse } from "~/utils/interfaces/FormActionResponse"
import { StatusMessage } from "~/components/StatusMessage"

/** redirectTo: where to land after signing in (a path on this site); defaults to /my-trips.
 *  className: the classes for the clickable trigger (a brand pill, a text link...).
 *  children: what the trigger says, e.g. "Sign Up or Sign In". */
type GoogleSignInButtonProps = { clientId: string; redirectTo?: string; className: string; children: ReactNode };

/** Shown when Google itself reports a failure, before our action is ever called. */
const googleFailedResponse: FormActionResponse = {
    success: false,
    status: { status: 400, data: null, message: "Google sign in failed. Please try again." },
};

/**
 * A sign-in trigger in our own style, built on the @react-oauth/google package.
 *
 * 1. GoogleOAuthProvider loads Google's script; useGoogleLogin gives us a function
 *    that opens Google's sign-in popup, which our own <button> calls when clicked
 * 2. the user signs in with Google, in a popup Google controls
 * 3. Google calls `onSuccess` with an access token
 * 4. the token is posted to the /api/sign-in action, which forwards it to the
 *    backend (google.utils.ts accepts access tokens as well as ID tokens).
 *    On success the action redirects; otherwise the message it returned is
 *    shown under the trigger
 *
 * We use our own button instead of Google's drawn one (GoogleLogin) because
 * Google's lives in an iframe, so its shape and wording can't match the brand.
 * The backend creates a profile the first time it sees a Google account, so
 * signing up and signing in are the same request.
 */
export function GoogleSignInButton(props: GoogleSignInButtonProps) {
    // useGoogleLogin only works inside the provider, so the trigger is its own component
    return (
        <GoogleOAuthProvider clientId={props.clientId}>
            <GoogleSignInTrigger {...props} />
        </GoogleOAuthProvider>
    );
}

function GoogleSignInTrigger(props: GoogleSignInButtonProps) {
    const { redirectTo, className, children } = props;

    // a fetcher posts to an action without leaving the page, and holds what it returned
    const fetcher = useFetcher<typeof action>();
    const isPosting = fetcher.state !== "idle";

    // true when Google reported a failure in its own popup
    const [googleFailed, setGoogleFailed] = useState(false);

    function handleSuccess(tokenResponse: TokenResponse) {
        setGoogleFailed(false);
        void fetcher.submit(
            { credential: tokenResponse.access_token, redirectTo: redirectTo ?? "" },
            { method: "post", action: "/api/sign-in/" },
        );
    }

    // opens Google's popup; the package asks for the openid, email and profile scopes
    const signIn = useGoogleLogin({
        onSuccess: handleSuccess,
        onError: () => setGoogleFailed(true),
    });

    // a redirect means success, so anything the action returned is a failure to show
    const actionResponse = isPosting ? undefined : fetcher.data;
    const response = googleFailed ? googleFailedResponse : actionResponse;

    return (
        <>
            <button type="button" className={className} disabled={isPosting} onClick={() => signIn()}>
                {children}
            </button>
            {isPosting && (
                <p role="status" className="mt-2 text-center text-sm text-gray-600">
                    Signing in with Google...
                </p>
            )}
            <StatusMessage actionData={response} />
        </>
    );
}
