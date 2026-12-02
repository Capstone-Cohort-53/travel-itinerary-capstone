import {useEffect, useRef, useState} from "react";
import {Link, redirect, useFetcher, useFetchers, useRevalidator} from "react-router";
import {z} from "zod";
import type {Route} from "./+types/royal-court";
import {endSession, requireSignedInUser} from "~/utils/session.server";
import {getTrip} from "~/utils/models/trip.model";
import {
    crownProposal,
    deleteProposal,
    getProposals,
    postProposal,
    type Proposal,
    ProposalFormSchema,
    setProposalVote
} from "~/utils/models/proposal.model";
import type {FormActionResponse} from "~/utils/interfaces/FormActionResponse";
import {StatusMessage} from "~/components/StatusMessage";
import {NeedIdeas} from "~/routes/activity/need-ideas";
import type {TripIdea} from "~/utils/trip-ideas";
import {chip, Crown, emphasis, eyebrow, Gem, goldButton, headline, outlineButton, Parchment, RoyalPage} from "~/components/royal";
// ADDED: the royal calendar under the propose form, and the activities it marks
import {activityDayCounts, RoyalCalendar} from "~/components/royal-calendar";
import {getActivitiesByTripId} from "~/utils/models/activity.model";

/**
 * The Royal Court: where the group decides what to do on the trip.
 * Anyone on the trip proposes activity ideas (typed in, or picked from "Need ideas?"),
 * everyone votes, and the organizer crowns a winner, which becomes a real activity
 * on the itinerary (the organizer then picks its date and time).
 */

export function meta({}: Route.MetaArgs) {
    return [{title: "Royal Court | TripsQueen"}];
}

export async function loader({request, params}: Route.LoaderArgs) {
    const user = await requireSignedInUser(request);

    // check the id before asking the API, so a mistyped URL gets a clear message
    const idResult = z.uuidv7().safeParse(params.tripId);
    if (!idResult.success) {
        return {trip: null, proposals: [], isOwner: false, myProfileId: user.profile.id, message: "That is not a valid trip link.", proposalsMessage: null, activityDays: {}};
    }
    const tripId = idResult.data;

    // CHANGED: also loads the activities, so the calendar can mark days that already have plans
    const [tripResult, proposalsResult, activitiesResult] = await Promise.all([getTrip(tripId, user), getProposals(tripId, user), getActivitiesByTripId(tripId, user)]);

    // the API no longer knows this user: its session ended before ours did
    if (tripResult.status.status === 401 || tripResult.status.status === 403) {
        throw await endSession(request);
    }
    if (tripResult.trip === null) {
        const message = tripResult.status.status === 404
            ? "This trip could not be found, or you are not a member of it."
            : tripResult.status.message;
        return {trip: null, proposals: [], isOwner: false, myProfileId: user.profile.id, message, proposalsMessage: null, activityDays: {}};
    }

    return {
        trip: tripResult.trip,
        proposals: proposalsResult.proposals,
        isOwner: tripResult.trip.ownerId === user.profile.id,
        myProfileId: user.profile.id,
        message: null,
        // ADDED: which days already have activities (empty if they couldn't be loaded; the calendar still shows the trip)
        activityDays: activityDayCounts(activitiesResult.activities),
        // the trip still shows when only the proposals failed, and says why
        proposalsMessage: proposalsResult.status.status === 200 ? null : proposalsResult.status.message,
    };
}

// every button on the page posts here with an `intent` saying what to do
export async function action({request, params}: Route.ActionArgs): Promise<FormActionResponse | Response> {
    const user = await requireSignedInUser(request);
    const formData = Object.fromEntries(await request.formData());
    const tripId = String(params.tripId);
    const proposalId = String(formData.proposalId ?? '');

    if (formData.intent === 'propose') {
        // never trust the browser: check the form again here
        const result = ProposalFormSchema.safeParse(formData);
        if (!result.success) {
            return {success: false, status: {status: 400, data: null, message: result.error.issues[0].message}};
        }
        const status = await postProposal(tripId, result.data, user);
        return status.status === 201
            ? {success: true, status: {...status, message: `"${result.data.name}" was proposed to the court!`}}
            : {success: false, status};
    }

    if (formData.intent === 'vote' || formData.intent === 'unvote') {
        const status = await setProposalVote(tripId, proposalId, formData.intent === 'vote', user);
        return status.status === 200 ? {success: true, status} : {success: false, status};
    }

    if (formData.intent === 'remove') {
        const status = await deleteProposal(tripId, proposalId, user);
        return status.status === 200
            ? {success: true, status: {...status, message: 'Idea removed.'}}
            : {success: false, status};
    }

    if (formData.intent === 'crown') {
        const {status, activity} = await crownProposal(tripId, proposalId, user);
        if (activity === null) {
            return {success: false, status};
        }
        // straight to the new activity's edit form, so the organizer can pick its date and time
        return redirect(`/travel-itinerary/${tripId}/activity/${activity.id}/edit`);
    }

    return {success: false, status: {status: 400, data: null, message: 'Unknown action.'}};
}

const backLinkClass = "inline-flex min-h-11 items-center rounded-md text-sm font-bold text-bay hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

// how often the page checks for other travelers' new ideas and votes
const LIVE_REFRESH_SECONDS = 10;

/**
 * Keeps the court live: re-runs the loader every few seconds so ideas and votes from
 * other travelers show up without reloading. It skips a check while the tab is in the
 * background or while one of your own votes/proposals is still saving (so it can't undo
 * what you just did on screen), and checks right away when you come back to the tab.
 */
function useLiveCourt() {
    const revalidator = useRevalidator();
    const fetchers = useFetchers();
    const isBusy = revalidator.state !== 'idle' || fetchers.some((fetcher) => fetcher.state !== 'idle');

    // the interval reads the latest values through refs, so it isn't restarted on every render
    const isBusyRef = useRef(isBusy);
    isBusyRef.current = isBusy;
    const revalidateRef = useRef(revalidator.revalidate);
    revalidateRef.current = revalidator.revalidate;

    useEffect(() => {
        const refresh = () => {
            if (document.visibilityState === 'visible' && !isBusyRef.current) {
                void revalidateRef.current();
            }
        };
        const timer = setInterval(refresh, LIVE_REFRESH_SECONDS * 1000);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, []);
}

export default function RoyalCourt(props: Route.ComponentProps) {
    // new ideas and votes from the rest of the group appear on their own
    useLiveCourt();
    const {trip, proposals, isOwner, myProfileId, message, proposalsMessage, activityDays} = props.loaderData;

    if (trip === null) {
        return (
            <RoyalPage width="max-w-3xl">
                <Parchment compact>
                    <Link to="/my-trips" className={backLinkClass}>← My Trips</Link>
                    <p className={`${eyebrow} mt-2`}>The Royal Court</p>
                    <p role="alert" className="mt-4 rounded-2xl border-[1.5px] border-ruby bg-ruby/5 p-5 font-medium text-ruby">{message}</p>
                </Parchment>
            </RoyalPage>
        );
    }

    const open = proposals.filter((proposal) => proposal.activityId === null);
    const crowned = proposals.filter((proposal) => proposal.activityId !== null);
    // the leader: the open idea with the most votes (the list already comes sorted), if anyone voted
    const leaderId = open.length > 0 && open[0].voteCount > 0 ? open[0].id : null;

    return (
        <RoyalPage>
            <Parchment>
                {/* header: back to the trip, the page title, and how it works */}
                <Link to={`/trip-itinerary/${trip.id}`} className={backLinkClass}>← {trip.title}</Link>
                <p className={`${eyebrow} mt-2`}>The Royal Court · {trip.destination}</p>
                <h1 className={`${headline} mt-2 text-4xl sm:text-5xl`}>Let the court <em className={emphasis}>decide</em></h1>
                <p className="mt-3 max-w-2xl text-[15px] text-bay">
                    Propose what the group should do, vote for your favorites, and {isOwner ? 'crown the winners' : 'the organizer crowns the winners'} to add them to the itinerary.
                </p>
                {/* tells people they don't need to reload to see the group's ideas */}
                <p className="mt-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-bay">
                    <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-[#2f9e5b]"/>
                    Live · new ideas and votes appear on their own
                </p>

                {/* CHANGED (layout): the ideas across the full width on top, and the three boxes (Propose an idea,
                    Need ideas?, Find a free day) side by side underneath, so a new idea pushes them down.
                    Was: the ideas on the left with the three boxes stacked in a sticky sidebar on the right. */}
                <div className="mt-8 space-y-8">
                    {/* the ideas, most votes first */}
                    <section aria-labelledby="court-ideas" className="min-w-0 space-y-4">
                        <h2 id="court-ideas" className="flex items-center gap-2.5 text-[13px] font-bold uppercase tracking-[0.22em] text-navy">
                            <Crown size={22}/>
                            <span>Ideas before the court</span>
                            <span aria-hidden="true" className="h-px min-w-6 flex-1 bg-navy"/>
                        </h2>

                        {proposalsMessage && (
                            <p role="alert" className="rounded-2xl border-[1.5px] border-ruby bg-ruby/5 p-5 font-medium text-ruby">{proposalsMessage}</p>
                        )}

                        {open.length === 0 && !proposalsMessage && (
                            <p className="rounded-2xl border-[1.5px] border-dashed border-bay bg-white/60 p-5 text-sm text-bay">
                                No ideas yet. Be the first to propose one!
                            </p>
                        )}

                        <ul className="space-y-3">
                            {open.map((proposal) => (
                                <ProposalCard key={proposal.id} proposal={proposal} isLeader={proposal.id === leaderId}
                                              canRemove={isOwner || proposal.proposedBy === myProfileId} canCrown={isOwner}/>
                            ))}
                        </ul>

                        {/* ideas already crowned, with a link to the activity each one became */}
                        {crowned.length > 0 && (
                            <div className="space-y-3 pt-4">
                                <h2 className="flex items-center gap-2.5 text-[13px] font-bold uppercase tracking-[0.22em] text-navy">
                                    <Gem color="gold" size={22}/>
                                    <span>Crowned</span>
                                    <span aria-hidden="true" className="h-px min-w-6 flex-1 bg-navy"/>
                                </h2>
                                <ul className="space-y-2">
                                    {crowned.map((proposal) => (
                                        <li key={proposal.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[1.5px] border-navy bg-white px-4 py-3">
                                            <span className="min-w-0 break-words font-display text-lg font-semibold text-navy">
                                                {proposal.name} <span className="text-sm font-normal text-bay">· {proposal.voteCount} {proposal.voteCount === 1 ? 'vote' : 'votes'}</span>
                                            </span>
                                            <Link to={`/travel-itinerary/${trip.id}/activity/${proposal.activityId}`}
                                                  className="inline-flex min-h-11 items-center text-sm font-bold text-bay underline underline-offset-2 hover:text-navy">
                                                On the itinerary →
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </section>

                    {/* the three boxes: phones one under another; tablets two side by side and the third below;
                        computers all three in a row. ProposeForm gives two of them (the form and Need ideas?) */}
                    <aside className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 lg:grid-cols-3">
                        <ProposeForm destination={trip.destination}/>
                        {/* ADDED: the trip's days and which already have activities, to help suggest ideas for free days */}
                        <div className="min-w-0">
                            <RoyalCalendar
                                startMonth={trip.startDate.toISOString().slice(0, 7)}
                                ranges={[{start: trip.startDate.toISOString().slice(0, 10), end: trip.endDate.toISOString().slice(0, 10), label: trip.title, tone: 'gold'}]}
                                markedDays={activityDays}
                                title="Find a free day"
                                legend={{gold: 'Trip days'}}
                                showFreeDays
                            />
                        </div>
                    </aside>
                </div>
            </Parchment>
        </RoyalPage>
    );
}

/** One idea: its details, who's voted, and the Vote / Crown / Remove buttons. */
function ProposalCard({proposal, isLeader, canRemove, canCrown}: { proposal: Proposal, isLeader: boolean, canRemove: boolean, canCrown: boolean }) {
    // each card gets its own fetcher, so voting on one card doesn't disable the others
    const fetcher = useFetcher<FormActionResponse>();
    const busyIntent = fetcher.state !== 'idle' ? fetcher.formData?.get('intent') : null;

    // show the vote right away instead of waiting for the server (it's corrected if the save fails)
    const optimisticVote = busyIntent === 'vote' ? true : busyIntent === 'unvote' ? false : proposal.hasMyVote;
    const optimisticCount = proposal.voteCount + (optimisticVote === proposal.hasMyVote ? 0 : optimisticVote ? 1 : -1);
    const place = [proposal.location, proposal.address].filter(Boolean).join(' · ');

    return (
        <li className={`rounded-2xl border-[1.5px] border-navy bg-white p-4 sm:p-5 ${isLeader ? 'shadow-[5px_5px_0_var(--color-gold)]' : ''}`}>
            <div className="flex gap-4">
                {/* the vote button with the count; gold when it has your vote */}
                <fetcher.Form method="post" className="shrink-0">
                    <input type="hidden" name="proposalId" value={proposal.id}/>
                    <button type="submit" name="intent" value={optimisticVote ? 'unvote' : 'vote'}
                            aria-pressed={optimisticVote}
                            aria-label={`${optimisticVote ? 'Remove your vote for' : 'Vote for'} ${proposal.name}. ${optimisticCount} ${optimisticCount === 1 ? 'vote' : 'votes'}.`}
                            className={`flex h-16 w-14 flex-col items-center justify-center rounded-xl border-[1.5px] border-navy text-navy transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 ${optimisticVote ? 'bg-gold shadow-[0_3px_0_var(--color-gold-dark)]' : 'bg-ivory hover:bg-gold/30'}`}>
                        <span aria-hidden="true" className="text-lg leading-none">{optimisticVote ? '♛' : '♔'}</span>
                        <span className="mt-1 font-display text-xl font-extrabold leading-none">{optimisticCount}</span>
                    </button>
                </fetcher.Form>

                <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words font-display text-[22px] font-semibold leading-tight text-navy">{proposal.name}</h3>
                        {isLeader && <span className={chip}>Leading</span>}
                    </div>
                    {place && <p className="break-words text-sm text-bay">📍 {place}</p>}
                    {proposal.description && <p className="break-words text-sm text-navy">{proposal.description}</p>}
                    <p className="text-xs text-bay">
                        Proposed by {proposal.proposerName}
                        {proposal.voterNames.length > 0 && <> · Votes: {proposal.voterNames.join(', ')}</>}
                    </p>

                    {(canCrown || canRemove) && (
                        <fetcher.Form method="post" className="flex flex-wrap gap-3 pt-2">
                            <input type="hidden" name="proposalId" value={proposal.id}/>
                            {canCrown && (
                                <button type="submit" name="intent" value="crown" disabled={fetcher.state !== 'idle'}
                                        className={`${goldButton} !min-h-10 !px-4 !py-2 !text-xs`}>
                                    {busyIntent === 'crown' ? 'Crowning…' : '♛ Crown it'}
                                </button>
                            )}
                            {canRemove && (
                                <button type="submit" name="intent" value="remove" disabled={fetcher.state !== 'idle'}
                                        className={`${outlineButton} !min-h-10 !border-ruby !px-4 !py-2 !text-xs !text-ruby`}>
                                    {busyIntent === 'remove' ? 'Removing…' : 'Remove'}
                                </button>
                            )}
                        </fetcher.Form>
                    )}
                    {fetcher.data && !fetcher.data.success && <StatusMessage actionData={fetcher.data}/>}
                </div>
            </div>
        </li>
    );
}

const emptyForm = {name: '', location: '', address: '', description: '', lat: '', lng: ''};

// the same label and field styles as "Summon Your Travelers" (routes/travel-itinerary/invite-form.tsx)
// CHANGED (restyle): gold labels on navy (was lilac)
const labelOnNavy = 'mb-1.5 block text-[11px] font-bold uppercase tracking-[0.16em] text-gold'
const inputOnNavy = 'block w-full min-w-0 rounded-xl border-[1.5px] border-white bg-white px-3.5 py-2.5 text-base text-navy placeholder:text-[#6b6f8f] focus:outline-none focus:ring-2 focus:ring-gold'

/** "Propose an idea": a short form, plus "Need ideas?" from Wikivoyage to fill it in. */
function ProposeForm({destination}: { destination: string | null }) {
    const fetcher = useFetcher<FormActionResponse>();
    const [values, setValues] = useState(emptyForm);
    const nameRef = useRef<HTMLInputElement>(null);
    const isSubmitting = fetcher.state !== 'idle';

    // clear the form once the idea is saved
    useEffect(() => {
        if (fetcher.state === 'idle' && fetcher.data?.success) {
            setValues(emptyForm);
        }
    }, [fetcher.state, fetcher.data]);

    // picking a "Need ideas?" suggestion fills in the form, ready to propose
    function pickIdea(idea: TripIdea) {
        setValues({
            name: idea.name.slice(0, 255),
            location: idea.name.slice(0, 255),
            address: idea.address.slice(0, 255),
            description: idea.description.slice(0, 1000),
            lat: idea.lat === null ? '' : String(idea.lat),
            lng: idea.lng === null ? '' : String(idea.lng),
        });
        nameRef.current?.focus();
    }

    const set = (field: keyof typeof emptyForm) => (event: { target: { value: string } }) =>
        setValues({
            ...values,
            [field]: event.target.value,
            // a typed-in place no longer matches the map pin and address from a picked suggestion, so drop them
            ...(field === 'location' ? {lat: '', lng: '', address: ''} : {}),
        });

    return (
        <>
            {/* the Royal Decree form look, matching "Summon Your Travelers" on Travelers & Invites:
                a navy panel with a thin gold inner frame, a white crown, gold labels and white fields
                (was the old indigo card with sunset stripes, from before the TripsQueen rebrand) */}
            <section aria-labelledby="propose-title" className="rounded-[20px] bg-navy p-1.5 text-white">
                <fetcher.Form method="post" className="space-y-4 rounded-2xl border border-gold/70 p-5" noValidate>
                    <input type="hidden" name="intent" value="propose"/>
                    <input type="hidden" name="lat" value={values.lat}/>
                    <input type="hidden" name="lng" value={values.lng}/>
                    <div className="flex items-center gap-3">
                        <Crown size={30} outline="#ffffff"/>
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold">Address the court</p>
                            <h2 id="propose-title" className="font-display text-2xl font-bold italic text-white">Propose an idea</h2>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="proposal-name" className={labelOnNavy}>Idea *</label>
                        <input ref={nameRef} id="proposal-name" name="name" required maxLength={255} value={values.name} onChange={set('name')}
                               placeholder="e.g., Sunset boat tour" className={inputOnNavy}/>
                    </div>
                    <div>
                        <label htmlFor="proposal-location" className={labelOnNavy}>Place (optional)</label>
                        <input id="proposal-location" name="location" maxLength={255} value={values.location} onChange={set('location')}
                               placeholder="e.g., Kiyomizu-dera" className={inputOnNavy}/>
                        {/* the address comes along when an idea is picked from "Need ideas?" */}
                        <input type="hidden" name="address" value={values.address}/>
                    </div>
                    <div>
                        <label htmlFor="proposal-description" className={labelOnNavy}>Why we should go (optional)</label>
                        <textarea id="proposal-description" name="description" maxLength={1000} rows={3} value={values.description} onChange={set('description')}
                                  placeholder="Sell it to the court!" className={inputOnNavy}/>
                    </div>

                    {/* gold, like the site's main buttons; dimmed (not muddy) until an idea is typed */}
                    <button type="submit" disabled={isSubmitting || values.name.trim() === ''}
                            className={`${goldButton} w-full focus-visible:ring-offset-navy disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none`}>
                        {isSubmitting ? 'Proposing…' : 'Propose to the court'}
                    </button>
                    {/* CHANGED: no "was proposed to the court!" box any more (its dark text was unreadable on navy,
                        and the new idea showing up in the list already says it worked). Only a failure is shown,
                        on white so it can be read. */}
                    {fetcher.data && !fetcher.data.success && (
                        <p role="alert" className="rounded-xl bg-white p-4 text-sm font-medium text-ruby">
                            {fetcher.data.status.message ?? "Your idea couldn't be proposed. Please try again."}
                        </p>
                    )}
                </fetcher.Form>
            </section>

            {/* Wikivoyage suggestions for the destination; picking one fills in the form above */}
            <NeedIdeas near={null} destination={destination} onPick={pickIdea}/>
        </>
    );
}
