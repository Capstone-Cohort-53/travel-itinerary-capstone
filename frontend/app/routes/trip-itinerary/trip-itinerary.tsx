import {Link, redirect, useFetcher} from "react-router";
import {z} from "zod";
import type {Route} from "./+types/trip-itinerary";
import {endSession, requireSignedInUser} from "~/utils/session.server";
import {deleteTrip, getTrip, type Trip} from "~/utils/models/trip.model";
import type {FormActionResponse} from "~/utils/interfaces/FormActionResponse";
import {StatusMessage} from "~/components/StatusMessage";
import {type Activity, getActivitiesByTripId} from "~/utils/models/activity.model";
import {googleMapsUrl} from "~/utils/google-maps";
import {chip, emphasis, eyebrow, Gem, goldButton, headline, outlineButton, Parchment, RoyalPage} from "~/components/royal";
import {getTripInviteKitchenSink} from "~/utils/models/trip-invite.model";
import {adultsAndChildren, type Attendance, getAttendance} from "~/utils/attendance";
import {AttendanceTileDetails} from "~/components/attendance-tile-details";
import {tripCountdown} from "~/utils/countdown";
import {TripWeatherCard} from "~/components/trip-weather";
import {QuickFactsCard} from "~/components/quick-facts";
import {LoadError} from "~/components/load-error";
import {CalendarButton} from "~/components/calendar-button";
import {TripSnapshotButton} from "~/components/trip-snapshot-button";
// ADDED: "Add TripsQueen to your phone" banner (PWA install)
import {InstallBanner} from "~/components/install-banner";

export function meta({}: Route.MetaArgs) {
    return [{title: "Trip Itinerary | TripsQueen"}];
}

// ADDED: "delete trip" at the bottom of the page. Deletes the trip, then goes back to My Trips
export async function action({request, params}: Route.ActionArgs): Promise<FormActionResponse | Response> {
    const user = await requireSignedInUser(request);
    const formData = await request.formData();
    if (formData.get("intent") !== "delete") {
        return {success: false, status: {status: 400, data: null, message: "Unknown request."}};
    }

    const status = await deleteTrip(params.tripId, user);
    // the API no longer knows this user: its session ended before ours did
    if (status.status === 401 || status.status === 403) {
        return await endSession(request);
    }
    if (status.status !== 200) {
        return {success: false, status};
    }
    return redirect("/my-trips");
}

// loads one trip and everything planned for it
export async function loader({request, params}: Route.LoaderArgs) {
    const user = await requireSignedInUser(request);

    // check the id before asking the API, so a mistyped URL gets a clear message
    const idResult = z.uuidv7().safeParse(params.tripId);
    if (!idResult.success) {
        return {trip: null, activities: [], isOwner: false, attendance: null, attendanceFailed: false, countdown: null, message: "That is not a valid trip link.", activitiesMessage: null};
    }
    const tripId = idResult.data;

    // fetch the trip and its activities at the same time instead of one after the other
    const [tripResult, activitiesResult] = await Promise.all([
        getTrip(tripId, user),
        getActivitiesByTripId(tripId, user),
    ]);

    // the API no longer knows this user: its session ended before ours did
    if (tripResult.status.status === 401 || tripResult.status.status === 403) {
        throw await endSession(request);
    }

    // no trip, or not one this user belongs to: there is no page without it
    if (tripResult.trip === null) {
        const message = tripResult.status.status === 404
            ? "This trip could not be found, or you are not a member of it."
            : tripResult.status.message;
        return {trip: null, activities: [], isOwner: false, attendance: null, attendanceFailed: false, countdown: null, message, activitiesMessage: null};
    }

    // the trip still shows when only the activities failed, and says why they are missing
    const activitiesMessage = activitiesResult.status.status === 200 ? null : activitiesResult.status.message;

    // Royal Headcount (organizer only): the same RSVP totals as the Travelers & Invites page,
    // from the same travelers list and the same getAttendance helper, so the two always match
    const isOwner = tripResult.trip.ownerId === user.profile.id;
    // null travelers = the list couldn't be loaded: the card says so instead of showing zeros
    const travelers = isOwner ? await getTripInviteKitchenSink(tripId, user) : null;
    const attendance = travelers ? getAttendance(travelers) : null;
    const attendanceFailed = isOwner && travelers === null;

    return {
        trip: tripResult.trip,
        activities: activitiesResult.activities,
        isOwner,
        attendance,
        attendanceFailed,
        // "103 days to go", worked out here on the server so the page shows the same text in the browser
        countdown: tripCountdown(tripResult.trip.startDate, tripResult.trip.endDate),
        message: null,
        activitiesMessage,
    };
}

type Day = { key: string; label: string; activities: Activity[] };

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// trip dates are calendar dates with no time zone, so show them as UTC to avoid slipping a day
function formatTripDate(date: Date | string): string {
    return new Date(date).toLocaleDateString(undefined, {timeZone: "UTC", month: "short", day: "numeric", year: "numeric"});
}

/** How many days the trip lasts, counting both the first and the last day. */
function tripLength(trip: Trip): number {
    return Math.round((new Date(trip.endDate).getTime() - new Date(trip.startDate).getTime()) / ONE_DAY_MS) + 1;
}

// activity times are saved as the clock time at the destination, marked UTC, so read them back in UTC
function formatTime(date: Date | string | null): string | null {
    return date === null ? null : new Date(date).toLocaleTimeString(undefined, {timeZone: "UTC", hour: "numeric", minute: "2-digit"});
}

function formatCost(cost: number): string {
    return cost === 0 ? "Free" : cost.toLocaleString(undefined, {style: "currency", currency: "USD"});
}

/** Groups activities into days by their start time, in order. Activities with no start time go last. */
function groupByDay(activities: Activity[]): Day[] {
    const sorted = [...activities].sort((a, b) => {
        if (a.startDatetime === null) return 1;
        if (b.startDatetime === null) return -1;
        return new Date(a.startDatetime).getTime() - new Date(b.startDatetime).getTime();
    });

    const days: Day[] = [];
    for (const activity of sorted) {
        const start = activity.startDatetime === null ? null : new Date(activity.startDatetime);
        const key = start === null ? "unscheduled" : start.toISOString().slice(0, 10);

        const lastDay = days[days.length - 1];
        if (lastDay && lastDay.key === key) {
            lastDay.activities.push(activity);
            continue;
        }

        const label = start === null
            ? "Not scheduled yet"
            : `Day ${days.length + 1} · ${start.toLocaleDateString(undefined, {timeZone: "UTC", weekday: "short", month: "short", day: "numeric"})}`;
        days.push({key, label, activities: [activity]});
    }
    return days;
}

/** The trip's name as a Playfair headline, its last word in italic ruby ("Weekend in *Santa Fe*"). */
function TripTitle({title}: { title: string }) {
    const words = title.trim().split(/\s+/);
    const last = words.pop() ?? "";
    return (
        <h1 className={`${headline} mt-2 break-words text-4xl sm:text-5xl`}>
            {words.length > 0 && `${words.join(" ")} `}<em className={emphasis}>{last}</em>
        </h1>
    );
}

const backLinkClass = "inline-flex min-h-11 items-center rounded-md text-sm font-bold text-bay hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

export default function TripItinerary(props: Route.ComponentProps) {
    const {trip, activities, isOwner, attendance, attendanceFailed, countdown, message, activitiesMessage} = props.loaderData;

    if (trip === null) {
        return (
            <RoyalPage width="max-w-3xl">
                <Parchment compact>
                    <Link to="/my-trips" className={backLinkClass}>← My Trips</Link>
                    <p className={`${eyebrow} mt-2`}>The royal itinerary</p>
                    <p role="alert" className="mt-4 rounded-2xl border-[1.5px] border-ruby bg-ruby/5 p-5 font-medium text-ruby">{message}</p>
                </Parchment>
            </RoyalPage>
        );
    }

    const days = groupByDay(activities);
    const length = tripLength(trip);

    return (
        <RoyalPage>
            <InstallBanner/>
            <Parchment>
                {/* header: back link, title and the trip's details, with the actions on the right */}
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0">
                        <Link to="/my-trips" className={backLinkClass}>← My Trips</Link>
                        <p className={`${eyebrow} mt-2`}>The royal itinerary</p>
                        <TripTitle title={trip.title}/>
                        <p className="mt-2 text-[15px] text-bay">
                            {trip.destination} · {formatTripDate(trip.startDate)} – {formatTripDate(trip.endDate)} · {length} {length === 1 ? "day" : "days"}
                        </p>
                        {/* countdown to the first day: gold while the trip is happening, navy before it */}
                        {countdown && (
                            <p className={`mt-3 inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-navy px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.14em] ${countdown.isActive ? "bg-gold text-navy" : "bg-navy text-white"}`}>
                                <span aria-hidden="true">⏳</span> {countdown.text}
                            </p>
                        )}
                    </div>

                    {/* phones: the buttons stacked full width (Edit trip and Add activity for the organizer only); wider screens: side by side on the right.
                        CHANGED: sm:items-start keeps every button its own height; before, the "Add to my calendar" message
                        made the row taller and stretched "+ Add activity" into a big gold circle */}
                    <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-start">
                        {isOwner && (
                            <Link to={`/trip-itinerary/${trip.id}/edit`} className={outlineButton}>
                                Edit trip
                            </Link>
                        )}
                        <Link to={`/travel-itinerary/${trip.id}`} className={outlineButton}>
                            Travelers &amp; Invites
                        </Link>
                        {/* Royal Court voting: everyone on the trip proposes and votes on ideas */}
                        <Link to={`/trip-itinerary/${trip.id}/royal-court`} className={outlineButton}>
                            ♛ Royal Court vote
                        </Link>
                        {/* ADDED: the "Getting ready" checklist: a private list plus one shared with everyone on the trip */}
                        <Link to={`/trip-itinerary/${trip.id}/checklist`} className={outlineButton}>
                            ✓ Getting ready
                        </Link>
                        {/* downloads the trip and its scheduled activities as an .ics file for Google, Apple or Outlook,
                            and says what was included, or why it didn't work */}
                        <CalendarButton tripId={trip.id} className={outlineButton}/>
                        {/* ADDED: a shareable JPG of the trip's dates on a calendar (dog sitter, parents...) */}
                        <TripSnapshotButton className={outlineButton} trip={{
                            title: trip.title,
                            destination: trip.destination,
                            startDate: new Date(trip.startDate).toISOString().slice(0, 10),
                            endDate: new Date(trip.endDate).toISOString().slice(0, 10),
                        }}/>
                        {isOwner && (
                            <Link to={`/travel-itinerary/${trip.id}/activity/new`} className={goldButton}>
                                + Add activity
                            </Link>
                        )}
                    </div>
                </div>

                {/* About this trip: a full-width card right under the trip's name and dates */}
                <div className="mt-6 space-y-6">
                    <TripCard trip={trip}/>
                    {/* the weather for the trip's dates (forecast, or last year's on the same dates) */}
                    <TripWeatherCard destination={trip.destination} startDate={trip.startDate} endDate={trip.endDate}/>
                    {/* currency and today's exchange rate, time difference, and public holidays during the trip */}
                    <QuickFactsCard destination={trip.destination} startDate={trip.startDate} endDate={trip.endDate}/>
                </div>

                {/*
                  phones: one column, attendance (organizer only), then the itinerary.
                  wide screens: the itinerary on the left, attendance on the right.
                  Non-organizers have no attendance card, so the itinerary takes the full width.
                */}
                <div className={`mt-6 sm:mt-8 grid gap-6 lg:items-start ${isOwner ? "lg:grid-cols-[1fr_18rem]" : ""}`}>
                    {isOwner && (attendance || attendanceFailed) && (
                        <div className="order-1 lg:order-2">
                            {attendance ? (
                                <AttendanceCard attendance={attendance}/>
                            ) : (
                                // the travelers list didn't load: say so, instead of a card full of zeros
                                <aside className="space-y-3 rounded-2xl border-[1.5px] border-navy bg-parchment/50 p-5">
                                    <h2 className="font-display text-2xl font-extrabold text-navy">Royal Headcount</h2>
                                    <LoadError compact message="The headcount couldn't be loaded, so no numbers are shown."/>
                                </aside>
                            )}
                        </div>
                    )}

                    {/* the itinerary, one section per day */}
                    <div className="order-2 min-w-0 space-y-8 lg:order-1">
                        {activitiesMessage && (
                            <p role="alert" className="rounded-2xl border-[1.5px] border-ruby bg-ruby/5 p-5 font-medium text-ruby">{activitiesMessage}</p>
                        )}

                        {days.map((day, index) => (
                            <section key={day.key} className="space-y-3">
                                {/* the day's name beside a gem, with a thin rule running to the edge */}
                                <h2 className="flex items-center gap-2.5 text-[13px] font-bold uppercase tracking-[0.22em] text-navy">
                                    <Gem color={index % 2 === 0 ? "ruby" : "gold"} size={22}/>
                                    <span>{day.label}</span>
                                    <span aria-hidden="true" className="h-px min-w-6 flex-1 bg-navy"/>
                                </h2>
                                {day.activities.map((activity) => (
                                    <ActivityCard key={activity.id} activity={activity}
                                                  detailsTo={`/travel-itinerary/${trip.id}/activity/${activity.id}`}
                                                  editTo={isOwner ? `/travel-itinerary/${trip.id}/activity/${activity.id}/edit` : undefined}/>
                                ))}
                            </section>
                        ))}
                    </div>
                </div>

                {/* ADDED: only the trip's planner can delete it */}
                {isOwner && <DeleteTripButton tripTitle={trip.title}/>}
            </Parchment>
        </RoyalPage>
    );
}

/**
 * ADDED: "delete trip" at the bottom of the trip. The same italic link style as "cancel"
 * on the Create Trip page, in Royal Ruby. Asks first, since it can't be undone.
 */
function DeleteTripButton({tripTitle}: { tripTitle: string }) {
    const fetcher = useFetcher<FormActionResponse>();
    const isDeleting = fetcher.state !== "idle";

    return (
        <div className="mt-10 flex flex-col items-center border-t border-navy/20 pt-6 sm:items-end">
            <fetcher.Form
                method="post"
                onSubmit={(event) => {
                    if (!window.confirm(`Delete “${tripTitle}”? Its activities, invites and RSVPs are deleted for everyone. This can't be undone.`)) {
                        event.preventDefault();
                    }
                }}
            >
                <input type="hidden" name="intent" value="delete"/>
                <button
                    type="submit"
                    disabled={isDeleting}
                    className="inline-flex min-h-11 items-center rounded-md px-2 font-display text-lg italic text-ruby underline decoration-[1.5px] underline-offset-4 hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {isDeleting ? "deleting…" : "delete trip"}
                </button>
            </fetcher.Form>
            <StatusMessage actionData={fetcher.data}/>
        </div>
    );
}

/**
 * The trip's RSVP totals (who's going, maybe, not going, or hasn't answered).
 * Was a "#" placeholder; it now uses the same getAttendance numbers as the
 * Attendance card on the Travelers & Invites page, so the two pages always match.
 */
function AttendanceCard({attendance}: { attendance: Attendance }) {
    // bar: the segment's color; box: the matching tile, with text dark or light enough to read on it
    const segments = [
        // CHANGED (restyle): gold, indigo, ruby and soft parchment, the same as the other attendance panels
        {label: "Going", group: attendance.going, bar: "bg-gold", box: "bg-gold text-navy", showHeadcount: true},
        {label: "Maybe", group: attendance.maybe, bar: "bg-bay", box: "bg-bay text-white", showHeadcount: true},
        {label: "Not going", group: attendance.notGoing, bar: "bg-ruby", box: "bg-ruby text-white", showHeadcount: false},
        {label: "No response", group: attendance.noResponse, bar: "bg-parchment", box: "bg-parchment text-navy", showHeadcount: false},
    ];
    const total = segments.reduce((sum, segment) => sum + segment.group.count, 0);
    const going = attendance.going;

    return (
        <aside className="rounded-2xl border-[1.5px] border-navy bg-parchment/50 p-5">
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-extrabold text-navy">Royal Headcount</h2>
                    <span className="inline-flex items-center rounded-full bg-navy px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
                        Organizer only
                    </span>
                </div>
                {/* trip RSVPs, the same wording and count as the Travelers & Invites page */}
                <p className="hidden text-sm text-bay lg:block">Trip RSVPs · {attendance.invited} invited</p>

                {/* one bar split by how people answered; empty parchment until there are RSVPs */}
                <div className="flex h-4 overflow-hidden rounded-full border-[1.5px] border-navy bg-parchment">
                    {total > 0 && segments.map((segment) => (
                        <div
                            key={segment.label}
                            className={segment.bar}
                            style={{width: `${(segment.group.count / total) * 100}%`}}
                        />
                    ))}
                </div>

                {/* phones: short lines under the bar instead of the four boxes, plus the headcount of everyone going */}
                <div className="space-y-1 text-xs text-bay lg:hidden">
                    <p>{segments.map((segment) => `${segment.group.count} ${segment.label.toLowerCase()}`).join(" · ")}</p>
                    <p>Headcount going: <span className="font-bold text-navy">{going.adults + going.children}</span> ({adultsAndChildren(going)})</p>
                </div>

                <dl className="hidden grid-cols-2 gap-2.5 lg:grid">
                    {segments.map((segment) => (
                        <div key={segment.label} className={`min-w-0 rounded-xl px-3.5 py-3 ${segment.box}`}>
                            <dt className="text-[10px] font-bold uppercase tracking-[0.14em]">{segment.label}</dt>
                            <dd className="mt-1 font-display text-2xl font-extrabold">{segment.group.count}</dd>
                            {/* headcount and names inside the tile, like the Travelers & Invites page */}
                            <AttendanceTileDetails group={segment.group} showHeadcount={segment.showHeadcount}/>
                        </div>
                    ))}
                </dl>
            </div>
        </aside>
    );
}

/** The full-width card under the trip's header: its description. */
function TripCard({trip}: { trip: Trip }) {
    return (
        <section className="rounded-2xl border-[1.5px] border-navy bg-white p-5 sm:p-6">
            <h2 className={eyebrow}>About this trip</h2>
            <p className="mt-2 break-words whitespace-pre-line text-lg leading-relaxed text-navy">{trip.description ?? "No description yet."}</p>
        </section>
    );
}

const activityLinkClass = "inline-flex min-h-11 items-center rounded-md underline underline-offset-2 hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

function ActivityCard({activity, detailsTo, editTo}: { activity: Activity; detailsTo: string; editTo?: string }) {
    const start = formatTime(activity.startDatetime);
    const end = formatTime(activity.endDatetime);
    // the one-line summary under the name: only the parts this activity has
    // the place opens in Google Maps (the app, on phones); the cost follows it
    const place = [activity.location, activity.address].filter(Boolean).join(" · ");
    const mapsUrl = googleMapsUrl(activity.location, activity.address);

    return (
        // phones: the time on its own line above the name, with Required beside it.
        // wider screens: the time in a column on the left and Required on the far right.
        <article className="flex flex-col gap-1 rounded-2xl border-[1.5px] border-navy bg-white px-4 py-4 sm:flex-row sm:gap-5 sm:px-5">
            <div className="flex items-start justify-between gap-2 sm:block sm:w-20 sm:shrink-0">
                {/* the time in Playfair italic, royal red so it stays readable at this size */}
                <p className="pt-0.5 font-display text-lg font-semibold italic text-ruby">
                    {start ?? "—"}
                    {end && (
                        <span className="sm:block sm:text-sm sm:font-medium">
                            <span className="sm:hidden"> – </span>
                            <span className="hidden sm:inline">to </span>
                            {end}
                        </span>
                    )}
                </p>
                {activity.mandatory && (
                    <span className={`${chip} sm:hidden`}>Required</span>
                )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
                {/* the name opens the activity's details page, where its map is */}
                <h3 className="break-words font-display text-[22px] font-semibold leading-tight text-navy">
                    <Link to={detailsTo} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">{activity.name}</Link>
                </h3>
                <p className="text-sm text-bay">
                    {mapsUrl && (
                        <a href={mapsUrl} target="_blank" rel="noreferrer" className="rounded-sm underline decoration-dotted underline-offset-2 hover:decoration-solid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                            📍 {place}<span className="sr-only"> (opens Google Maps in a new tab)</span>
                        </a>
                    )}
                    {mapsUrl && " · "}{formatCost(activity.cost)}
                </p>
                {activity.description && <p className="text-sm text-navy">{activity.description}</p>}
                {activity.notes && <p className="text-sm italic text-bay">Note: {activity.notes}</p>}
                <div className="flex flex-wrap gap-x-5 text-sm font-bold text-bay">
                    <Link to={detailsTo} className={activityLinkClass}>View details &amp; map</Link>
                    {editTo && <Link to={editTo} className={activityLinkClass}>Edit</Link>}
                </div>
            </div>

            {activity.mandatory && (
                <span className="hidden self-start sm:block"><span className={chip}>Required</span></span>
            )}
        </article>
    );
}
