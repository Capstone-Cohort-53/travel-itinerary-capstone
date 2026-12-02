import type {Route} from "./+types/create-trip";
import {requireSignedInUser} from "~/utils/session.server";
import {getMyTrips, postTrip} from "~/utils/models/trip.model";
// ADDED: the calendar shows the user's other trips
import {tripRanges} from "~/components/royal-calendar";
import {emptyTrip, TripFormPage} from "~/routes/create-trip/trip-form";
import {handleTripForm} from "~/routes/create-trip/trip-form.server";
import {Crown, emphasis} from "~/components/royal";

export function meta({}: Route.MetaArgs) {
    return [{title: "Create Trip | TripsQueen"}];
}

//STEP 4: the loader. Only signed-in users can create a trip
export async function loader({request}: Route.LoaderArgs) {
    const user = await requireSignedInUser(request);
    // ADDED: the user's trips for the calendar (if they can't be loaded, the calendar just shows none)
    const {trips} = await getMyTrips(user);
    return {
        calendarTrips: tripRanges(trips, "indigo"),
        // the calendar opens on this month until a start date is picked
        calendarMonth: new Date().toISOString().slice(0, 7),
        // ADDED (busy days): the same public Google client id the navbar uses for sign-in
        googleClientId: process.env.GOOGLE_CLIENT_ID ?? null,
    };
}

// the form and its checks live in trip-form.tsx, shared with Edit Trip
export async function action({request}: Route.ActionArgs) {
    // the API requires an image and the form does not ask for one, so every trip gets the site's background photo
    const image = new URL("/bg_reduced.jpeg", request.url).href;
    return handleTripForm(
        request,
        (data, user) => postTrip(data, user, image),
        // the new trip's itinerary
        (status) => `/trip-itinerary/${(status.data as { id: string }).id}`,
    );
}

export default function CreateTrip({loaderData}: Route.ComponentProps) {
    return (
        <TripFormPage
            eyebrowText="A new decree"
            heading={<>Proclaim a <em className={emphasis}>new trip</em></>}
            intro="Name it, place it, date it. Activities and invitations come next."
            defaultValues={emptyTrip}
            submitLabel={<>Seal it<br/>Save<br/>trip</>}
            backTo="/my-trips"
            backLabel="My Trips"
            aside={<NextUpCard/>}
            calendarTrips={loaderData.calendarTrips}
            calendarMonth={loaderData.calendarMonth}
            googleClientId={loaderData.googleClientId}
        />
    );
}

/** The small card beside the form: what happens after the trip is saved. */
function NextUpCard() {
    return (
        <div className="rounded-2xl border-[1.5px] border-navy bg-parchment/60 p-5">
            <Crown size={28}/>
            <h2 className="mt-2 font-display text-xl font-extrabold text-navy">Next up</h2>
            <p className="mt-1 text-sm text-navy">After you save, add activities to each day and invite your travelers.</p>
        </div>
    );
}
