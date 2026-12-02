import {Link, redirect, useFetcher} from "react-router";
import {useForm} from "@tanstack/react-form";
import type {Route} from "./+types/reuse-trip";
import {endSession, requireSignedInUser} from "~/utils/session.server";
import {copyTrip, getTrip, ReuseTripSchema, reusedEndDate, type ReuseTrip} from "~/utils/models/trip.model";
import {getActivitiesByTripId} from "~/utils/models/activity.model";
import type {FormActionResponse} from "~/utils/interfaces/FormActionResponse";
import {FieldError} from "~/components/FieldError";
import {StatusMessage} from "~/components/StatusMessage";
import {emphasis, eyebrow, GemDivider, headline, input, label, Parchment, RoyalPage, WaxSealButton} from "~/components/royal";

// ADDED: the "Reuse a past trip" page. Copies a trip and all of its activities into a new trip
// that starts on the date the user picks. The copy is a normal trip: edit, invite and add
// activities to it like any other.

export function meta({}: Route.MetaArgs) {
    return [{title: "Reuse Trip | TripsQueen"}];
}

// "Mar 12, 2027". Trip dates are midnight UTC, so format in UTC or they show a day early
function formatDate(date: Date | string) {
    const value = typeof date === "string" ? new Date(`${date}T00:00Z`) : date;
    return value.toLocaleDateString("en-US", {timeZone: "UTC", month: "short", day: "numeric", year: "numeric"});
}

// the trip to copy, plus how many activities come with it.
// CHANGED: only the trip's planner may reuse it (was: anyone who owned or joined it)
export async function loader({request, params}: Route.LoaderArgs) {
    const user = await requireSignedInUser(request);
    const {status, trip} = await getTrip(params.tripId, user);

    // the API no longer knows this user: its session ended before ours did
    if (status.status === 401 || status.status === 403) {
        throw await endSession(request);
    }
    if (trip === null || trip.ownerId !== user.profile.id) {
        throw new Response(null, {status: 404, statusText: "Trip not found."});
    }

    const {activities} = await getActivitiesByTripId(trip.id, user);
    return {
        trip: {
            id: trip.id,
            title: trip.title,
            destination: trip.destination,
            dates: `${formatDate(trip.startDate)} – ${formatDate(trip.endDate)}`,
            // sent as text so the browser can work out the new end date as the user picks a start date
            startDate: trip.startDate.toISOString().slice(0, 10),
            endDate: trip.endDate.toISOString().slice(0, 10),
        },
        activityCount: activities.length,
    };
}

// copy the trip, then go straight to the new trip's itinerary
export async function action({request, params}: Route.ActionArgs): Promise<FormActionResponse | Response> {
    const user = await requireSignedInUser(request);
    const formData = Object.fromEntries(await request.formData());

    // never trust the browser: validate again with the same schema the form used
    const result = ReuseTripSchema.safeParse(formData);
    if (!result.success) {
        return {success: false, status: {status: 400, data: null, message: result.error.issues[0].message}};
    }

    const status = await copyTrip(params.tripId, result.data, user);
    if (status.status === 401 || status.status === 403) {
        return await endSession(request);
    }
    if (status.status !== 200) {
        return {success: false, status};
    }
    return redirect(`/trip-itinerary/${(status.data as { id: string }).id}`);
}

export default function ReuseTripPage({loaderData}: Route.ComponentProps) {
    const {trip, activityCount} = loaderData;
    const fetcher = useFetcher<FormActionResponse>();
    const isCopying = fetcher.state !== "idle";

    const defaultValues: ReuseTrip = {startDate: ""};
    const form = useForm({
        defaultValues,
        validators: {onChange: ReuseTripSchema, onSubmit: ReuseTripSchema},
        onSubmit: async ({value}) => {
            await fetcher.submit(value, {method: "post"});
        },
    });

    // the original trip's dates, for working out the copy's end date
    const original = {startDate: new Date(`${trip.startDate}T00:00Z`), endDate: new Date(`${trip.endDate}T00:00Z`)};

    return (
        <RoyalPage width="max-w-3xl">
            <Parchment>
                <Link
                    to="/my-trips"
                    className="inline-flex min-h-11 items-center rounded-md text-sm font-bold text-bay hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                    ← My Trips
                </Link>

                <header className="mt-2 flex flex-col items-center gap-3 text-center">
                    <p className={eyebrow}>Reuse a past trip</p>
                    <h1 className={`${headline} break-words text-4xl sm:text-5xl`}>
                        Once more to <em className={emphasis}>{trip.destination}</em>
                    </h1>
                    <p className="max-w-xl text-base text-bay">
                        Pick a new start date. We'll copy <strong className="text-navy">{trip.title}</strong> and
                        its {activityCount === 1 ? "1 activity" : `${activityCount} activities`}, keeping every activity on the same day of the trip.
                    </p>
                </header>

                <div className="my-8">
                    <GemDivider color="ruby"/>
                </div>

                <form
                    className="mx-auto flex max-w-md flex-col gap-5"
                    noValidate
                    onSubmit={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        void form.handleSubmit();
                    }}
                >
                    {/* the trip being copied */}
                    <div className="rounded-2xl border-[1.5px] border-navy bg-white p-4">
                        <p className={label}>The original</p>
                        <p className="break-words font-display text-xl font-semibold text-navy">{trip.title}</p>
                        <p className="text-sm text-bay">{trip.destination} · {trip.dates}</p>
                    </div>

                    <form.Field name="startDate">
                        {(field) => (
                            <div>
                                <label htmlFor="startDate" className={label}>New start date</label>
                                <input
                                    type="date"
                                    id="startDate"
                                    name={field.name}
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(event) => field.handleChange(event.target.value)}
                                    // iOS Safari gives date inputs their own width; the added classes keep it inside the card
                                    className={`${input} text-base block w-full min-w-0 max-w-full appearance-none`}
                                    aria-invalid={field.state.meta.isTouched && !field.state.meta.isValid}
                                    aria-describedby="startDate-error startDate-preview"
                                />
                                <FieldError id="startDate-error" meta={field.state.meta}/>
                                {/* the copy's dates, so there are no surprises */}
                                <p id="startDate-preview" className="mt-2 text-sm text-navy" aria-live="polite">
                                    {ReuseTripSchema.safeParse({startDate: field.state.value}).success
                                        ? <>New dates: <strong>{formatDate(field.state.value)} – {formatDate(reusedEndDate(original, field.state.value))}</strong></>
                                        : "The trip keeps its length, so the end date is set for you."}
                                </p>
                            </div>
                        )}
                    </form.Field>

                    <p className="text-sm text-bay">
                        Travelers, invitations and Royal Court votes stay with the old trip. Invite your court again from the new one.
                    </p>

                    <div className="flex flex-wrap items-center justify-center gap-6 pt-2">
                        <Link
                            to="/my-trips"
                            className="inline-flex min-h-11 items-center rounded-md px-2 font-display text-lg italic text-navy underline decoration-[1.5px] underline-offset-4 hover:text-bay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                        >
                            cancel
                        </Link>
                        <form.Subscribe selector={(formState) => formState.canSubmit}>
                            {(canSubmit) => (
                                <WaxSealButton type="submit" disabled={!canSubmit || isCopying}>
                                    {isCopying ? <>Copying…</> : <>Seal it<br/>Reuse<br/>trip</>}
                                </WaxSealButton>
                            )}
                        </form.Subscribe>
                    </div>

                    <StatusMessage actionData={fetcher.data}/>
                </form>
            </Parchment>
        </RoyalPage>
    );
}
