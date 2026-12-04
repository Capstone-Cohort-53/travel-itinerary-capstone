import {Link} from "react-router";
import {createTheme, Table, TableBody, TableCell, TableHead, TableHeadCell, TableRow} from "flowbite-react";
// TravelerRow = table row (tablet/desktop), TravelerCard = stacked row (phones)
import {TravelerCard, TravelerRow} from "~/routes/travel-itinerary/traveler-row";
import {InviteForm} from "~/routes/travel-itinerary/invite-form";
import type {Route} from "./+types/travel-itinerary";
import {requireSignedInUser} from "~/utils/session.server";
import {getTripByTripId} from "~/utils/models/trip.model";
import {
    deleteTripInvite,
    getTripInviteKitchenSink,
    getTripInviteLink,
    InviteLinkSchema,
    postTripInvite,
    putTripInvite,
    TripInviteEditFormSchema,
    TripInviteFormSchema,
    inviteExpiryMoment
} from "~/utils/models/trip-invite.model";
import type {FormActionResponse} from "~/utils/interfaces/FormActionResponse";
import {AcceptInviteFormSchema, putMember} from "~/utils/models/member.model";
import {UpdateRsvpForm} from "~/routes/travel-itinerary/update-rsvp-form";
import {Crown, Gem, Parchment, RoyalPage, eyebrow, emphasis, headline, outlineButton} from "~/components/royal";
import {getAttendance} from "~/utils/attendance";
import {AttendanceTileDetails} from "~/components/attendance-tile-details";
import {LoadError} from "~/components/load-error";
// ADDED: "Add TripsQueen to your phone" banner (PWA install)
import {InstallBanner} from "~/components/install-banner";
// roster table in the Royal Decree look: white rows, small Blue Bay capitals
// over a navy rule for the header, rows split by a thin parchment line (no stripes)
const royalTableTheme = createTheme({
    table: {
        root: {
            base: "w-full text-left text-sm text-navy",
            shadow: "hidden",
        },
        head: {
            base: "text-[11px] uppercase tracking-[0.16em] text-bay",
            cell: {
                // CHANGED (restyle): px-2.5 (was px-3) so the wider Jost text still fits beside the sidebar
                base: "bg-white px-2.5 py-3 font-bold text-bay border-b-[1.5px] border-navy"
            }
        },
        // less padding than Flowbite's default (px-6 py-4) so the table fits beside the Attendance sidebar
        body: {
            cell: {
                base: "px-2.5 py-3" // CHANGED (restyle): was px-3, see the header cells above
            }
        },
        row: {
            base: "bg-white border-b border-parchment text-navy"
        }
    }
});


// the browser tab title; this page had none, so the tab showed the web address
export function meta({}: Route.MetaArgs) {
    return [{title: "Travelers & Invites | TripsQueen"}]
}

export async function loader ({request, params}: Route.LoaderArgs) {
// console.log(params.id)
    const signedInUser= await requireSignedInUser(request)
    // grab the trip by trip Id

    const trip = await getTripByTripId(params.id, signedInUser)
    if (trip === null) {
        return {trip, travelers: [], travelersFailed: false, myMember: null, isOwner: false}
    }

    // null means the list couldn't be loaded; the page says so instead of showing 0 travelers
    const loadedTravelers = await getTripInviteKitchenSink(trip.id,signedInUser )
    const travelers = loadedTravelers ?? []
    const travelersFailed = loadedTravelers === null


    const myMember = travelers.find(
        (t) => t.invite.acceptedProfileId === signedInUser.profile.id
    )?.member ?? null
    // only the trip owner sees the roster's Edit and Remove buttons
    const isOwner = trip.ownerId === signedInUser.profile.id
        return {trip, travelers, travelersFailed, myMember, isOwner}
}


export async function action({request, params}: Route.ActionArgs): Promise<FormActionResponse> {
    const signedInUser = await requireSignedInUser(request)
    const formData = Object.fromEntries(await request.formData())

    // roster Edit row: fix a pending invite's name, email or cell number
    if (formData.intent === 'edit-invite') {
        const result = TripInviteEditFormSchema.safeParse(formData)
        if (!result.success) {
            return {success: false, status: {status: 400, data: null, message: result.error.issues[0].message}}
        }
        const status = await putTripInvite(params.id, String(formData.inviteId), result.data, signedInUser)
        if (status.status !== 200) {
            return {success: false, status}
        }
        return {success: true, status: {...status, message: 'Traveler updated!'}}
    }

    // ADDED (text invite): fetch the link + message for one pending invite so the browser can open the Messages app
    if (formData.intent === 'text-invite') {
        const status = await getTripInviteLink(params.id, String(formData.inviteId), signedInUser)
        if (status.status !== 200) {
            return {success: false, status}
        }
        // check the shape before handing it to the browser
        const link = InviteLinkSchema.safeParse(status.data)
        if (!link.success) {
            return {success: false, status: {status: 500, data: null, message: "Couldn't prepare the text. Please try again."}}
        }
        return {success: true, status: {...status, data: link.data}}
    }

    // roster Remove button: delete the invite (and their spot on the trip, if they accepted)
    if (formData.intent === 'remove-traveler') {
        const status = await deleteTripInvite(params.id, String(formData.inviteId), signedInUser)
        if (status.status !== 200) {
            return {success: false, status}
        }
        return {success: true, status: {...status, message: 'Traveler removed.'}}
    }

    if (formData.intent === 'update-rsvp') {
        const result = AcceptInviteFormSchema.safeParse(formData)
        if (!result.success) {
            return {success: false, status: {status: 400, data: null, message: result.error.issues[0].message}}
        }
        const status = await putMember(String(formData.memberId), result.data, signedInUser)
        if (status.status !== 200) {
            return {success: false, status}
        }
        return {success: true, status: {...status, message: 'Your RSVP was updated!'}}
    }

    // never trust the browser: validate again with the same schema the form used
    const result = TripInviteFormSchema.safeParse(formData)
    if (!result.success) {
        return {success: false, status: {status: 400, data: null, message: result.error.issues[0].message}}
    }

    const {name, email, cellNumber, expiresAt} = result.data
    const status = await postTripInvite(params.id, {
        name,
        email: email || undefined,          // '' means not provided
        cellNumber: cellNumber || undefined,
        // a picked date means "through the end of that day", wherever the invitee is (see inviteExpiryMoment)
        expiresAt: expiresAt ? inviteExpiryMoment(expiresAt) : null,
    }, signedInUser)

    if (status.status !== 201) {
        return {success: false, status}
    }

    // the API says whether the invite EMAIL went out (the invite itself is saved either way),
    // so the organizer isn't told "sent" when nobody actually got anything
    const emailSent = (status.data as { emailSent?: boolean | null } | null)?.emailSent
    if (emailSent === false) {
        return {success: true, warning: true, status: {...status, message: `${name} was added to the trip, but the invite email couldn't be sent. Remove them and invite again later, or let them know another way.`}}
    }
    if (emailSent === null) {
        return {success: true, status: {...status, message: `${name} was added to the trip. No email address was given, so no email was sent: let them know another way.`}}
    }
    return {success: true, status: {...status, message: `Invitation emailed to ${name}!`}}

}



export default function TravelItinerary(props: Route.ComponentProps) {
const {trip, travelers, travelersFailed, myMember, isOwner} = props.loaderData
    if (trip === null) {
        return (
            <RoyalPage width="max-w-xl">
                <Parchment compact>
                    <div className="text-center">
                        <p className={eyebrow}>Travelers & Invites</p>
                        <h1 className={`${headline} mt-3 text-4xl`}>Trip <em className={emphasis}>not found</em></h1>
                    </div>
                </Parchment>
            </RoyalPage>
        )

    }

    // RSVP totals come from the shared helper, so the trip itinerary's Royal Headcount card shows the same numbers
    const attendance = getAttendance(travelers)

    // the four RSVP answers. CHANGED (restyle): gold, indigo, ruby and soft parchment (was peach, lilac, watermelon, mist).
    // each color carries its own text color, and every tile shows its label, so color is never the only clue.
    // showHeadcount: only Going and Maybe bring people, so only they list adults and children
    const segments = [
        {label: 'Going', group: attendance.going, color: 'bg-gold text-navy', showHeadcount: true},
        {label: 'Maybe', group: attendance.maybe, color: 'bg-bay text-white', showHeadcount: true},
        {label: 'Not going', group: attendance.notGoing, color: 'bg-ruby text-white', showHeadcount: false},
        {label: 'No response', group: attendance.noResponse, color: 'bg-parchment text-navy', showHeadcount: false},
    ]
    const totalAnswers = segments.reduce((sum, segment) => sum + segment.group.count, 0)

    return (
        <RoyalPage>
        <InstallBanner/>
        <Parchment>
            {/* header: titles on the left, a button back to the trip's activities on the right.
                phones: the button sits under the titles at full width */}
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                    {/* small Blue Bay eyebrow with the trip title, big Playfair page title, then destination and dates */}
                    <p className={`${eyebrow} break-words`}>Travelers & Invites · {trip.title}</p>
                    <h1 className={`${headline} mt-3 text-4xl sm:text-5xl lg:text-6xl`}>Your <em className={emphasis}>Royal Court</em></h1>
                    <p className="mt-3 text-sm font-bold uppercase tracking-[0.16em] text-bay">
                        {trip.destination} · {trip.startDate.toLocaleDateString('en-US', {timeZone:'UTC'})} - {trip.endDate.toLocaleDateString('en-US', {timeZone:'UTC'})}</p>
                </div>
                <Link
                    to={`/trip-itinerary/${trip.id}`}
                    className={`${outlineButton} w-full shrink-0 sm:w-auto`}
                >
                    ← Back to activities
                </Link>
            </div>
            {/* large screens: page content on the left, a narrow Attendance sidebar on the right (like the trip itinerary) */}
            <div className="grid gap-6 lg:grid-cols-[1fr_16rem] lg:items-start">
            {/* CHANGED: the invite form is first on the page, on phones and large screens (it used to be last).
                Every card is now its own item of the grid below, so phones stack them in this order:
                invite form, Attendance, Royal Court, your RSVP; spacing comes from the grid's gap-6 */}
            <section className="min-w-0 lg:col-start-1">
                <InviteForm/>
            </section>


            {/* Attendance card: parchment with a navy border and a gem.
                phones and tablets: CHANGED, second, right after the invite form (before the Royal Court card);
                large screens: a sticky sidebar on the right, beside the left-hand cards (row-span = how many there are) */}
            <aside className={`min-w-0 rounded-2xl border-[1.5px] border-navy bg-white lg:col-start-2 lg:row-start-1 lg:sticky lg:top-24 ${myMember ? 'lg:row-span-3' : 'lg:row-span-2'}`}>
                <div className="space-y-4 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                        <Gem color="gold" size={22}/>
                        <h2 className="font-display text-2xl font-bold italic text-navy">Attendance</h2>
                        <span className="rounded-full bg-navy px-2.5 py-1 text-[10px] font-bold uppercase leading-tight tracking-[0.14em] text-white">
                            Organizer only
                        </span>
                    </div>
                    {/* the travelers list didn't load: no numbers at all, rather than a misleading "0 invited" */}
                    {travelersFailed ? (
                        <LoadError compact message="Attendance couldn't be loaded, so no numbers are shown."/>
                    ) : (<>
                    <p className="text-sm text-bay">Trip RSVPs · {travelers.length} invited</p>

                    {/* one bar split by how people answered; empty parchment until someone is invited */}
                    <div className="flex h-4 overflow-hidden rounded-full border-[1.5px] border-navy bg-parchment">
                        {totalAnswers > 0 && segments.map((segment) => (
                            <div key={segment.label} className={segment.color}
                                 style={{width: `${(segment.group.count / totalAnswers) * 100}%`}}/>
                        ))}
                    </div>

                    {/* colored tiles with Playfair numbers, like the design; 2x2, one row of four on tablets */}
                    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
                        {segments.map((segment) => (
                            <div key={segment.label} className={`rounded-[14px] px-3.5 py-3 ${segment.color}`}>
                                <dt className="text-[10px] font-bold uppercase tracking-[0.14em]">
                                    {segment.label}
                                </dt>
                                <dd className="mt-1 font-display text-3xl font-semibold leading-none">{segment.group.count}</dd>
                                {/* headcount and names now sit inside each tile (was one "Headcount: …" line under the tiles) */}
                                <AttendanceTileDetails group={segment.group} showHeadcount={segment.showHeadcount}/>
                            </div>
                        ))}
                    </dl>
                    </>)}
                </div>
            </aside>

            {/* white roster card with a navy border, like the design */}
            <section className="min-w-0 overflow-hidden rounded-[18px] border-[1.5px] border-navy bg-white lg:col-start-1">
                <div className="flex items-center gap-2 px-4 py-4 sm:px-5">
                    <Crown size={24}/>
                    <h2 className="font-display text-2xl font-bold italic text-navy">The Royal Court</h2>
                </div>
                {/* ADDED (text invite): shown once, only when at least one Text invite button is on the page,
                    so owners on a computer know why the button may do nothing there */}
                {isOwner && travelers.some((t) => t.invite.status === 'pending' && t.invite.cellNumber) && (
                    <p className="-mt-2 px-4 pb-4 text-xs text-bay sm:px-5">
                        Text invite only works if you are viewing this site on mobile. On a computer, use Copy link instead.
                    </p>
                )}

                {/* phones and small tablets: stacked rows */}
                {/* the travelers list didn't load: say so, instead of "No travelers summoned yet" */}
                {travelersFailed && (
                    <div className="border-t-[1.5px] border-navy p-4">
                        <LoadError message="We couldn't load this trip's travelers right now."/>
                    </div>
                )}

                <ul className={`md:hidden border-t-[1.5px] border-navy ${travelersFailed ? 'hidden' : ''}`}>
                    {travelers.length === 0
                        ? <li className="px-4 py-4 text-sm text-bay">No travelers summoned yet</li>
                        : travelers.map((traveler) => <TravelerCard key={traveler.invite.id} traveler={traveler} isOwner={isOwner}/>)}
                </ul>

                {/* md and up: full table. The short columns (RSVP, Status, Adults, Children, actions) shrink to
                    their content with w-px, so the leftover room goes to Traveler and Contact; if it still
                    doesn't fit, it scrolls sideways inside this card instead of the page */}
                <div className={`hidden overflow-x-auto ${travelersFailed ? '' : 'md:block'}`}>
                <Table theme={royalTableTheme.table}>
                    <TableHead>
                        <TableRow>
                            <TableHeadCell>Traveler</TableHeadCell>
                            {/* email and phone share one column, stacked, so the table fits beside the Attendance sidebar */}
                            <TableHeadCell>Contact</TableHeadCell>
                            {/* RSVP = yes/no/maybe; Status = color-coded invite badge */}
                            <TableHeadCell className="w-px whitespace-nowrap">RSVP</TableHeadCell>
                            <TableHeadCell className="w-px whitespace-nowrap">Status</TableHeadCell>
                            <TableHeadCell className="w-px whitespace-nowrap text-center">Adults</TableHeadCell>
                            <TableHeadCell className="w-px whitespace-nowrap text-center">Children</TableHeadCell>
                            {isOwner && <TableHeadCell className="w-px"><span className="sr-only">Actions</span></TableHeadCell>}
                        </TableRow>
                    </TableHead>

                    <TableBody className={'text-sm text-navy'}>
                        {travelers.length === 0
                            ? <TableRow><TableCell colSpan={isOwner ? 7 : 6 /* 6 columns, plus Actions for the trip owner */} className="text-bay">No travelers summoned yet</TableCell></TableRow>
                            : travelers.map((traveler) => <TravelerRow key={traveler.invite.id} traveler={traveler} isOwner={isOwner}/>)}

                    </TableBody>
                </Table>
                </div>
            </section>

            {/* CHANGED: "update my RSVP" is now at the very bottom of the page content (it used to be at the top) */}
            {myMember && <div className="min-w-0 lg:col-start-1"><UpdateRsvpForm member={myMember}/></div>}
            </div>


        </Parchment>
        </RoyalPage>
    )
}
// Might want to incorporate for final submission:
//Breadcrumbs or a "Back" Button: Since this is a specific trip's roster, a simple link at the very top left (like ← Back to Dashboard or Trips / Summer Vacation / Invites) helps users orient themselves.
//
// Table Action Buttons: Your Traveler Roster displays data, but there is no way to manage it. Adding an "Actions" column with Edit (✏️) and Delete (🗑️) icons would allow users to update RSVPs or remove guests.
//
// Manual "Add Guest" Option: You have a form to send email invitations, but you may want a button to manually add a traveler to the roster (e.g., for children or guests without email).
//
// Success Notifications (Toasts): When a user clicks "Send Invitations," there is currently no placeholder for a success message. Adding a temporary pop-up (toast) confirming the emails were sent provides necessary user feedback.