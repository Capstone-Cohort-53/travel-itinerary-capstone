import {useRef, useState, type ChangeEvent, type ReactNode} from "react";
import {Link, useFetcher} from "react-router";
import {useForm, type AnyFieldApi} from "@tanstack/react-form";
import {ActivityFormSchema, type ActivityForm} from "~/utils/models/activity.model";
import type {Trip} from "~/utils/models/trip.model";
import type {FormActionResponse} from "~/utils/interfaces/FormActionResponse";
import {StatusMessage} from "~/components/StatusMessage";
import type {Coordinates, PlaceSuggestion} from "~/utils/place-search";
import {PlaceSearchInput} from "~/routes/activity/place-search-input";
import {NeedIdeas} from "~/routes/activity/need-ideas";
import type {TripIdea} from "~/utils/trip-ideas";
import {card, chip, eyebrow, GemDivider, headline, label, Parchment, RoyalPage, WaxSealButton} from "~/components/royal";
// ADDED: the royal calendar in the side panel
import {RoyalCalendar} from "~/components/royal-calendar";

/**
 * The activity form the Add and Edit pages share. TanStack Form validates with
 * the Zod schema as the user types; on submit the values go to the page's own
 * action, which validates again and saves. The action redirects to the trip's
 * itinerary on success, or returns a message that shows above the buttons.
 *
 * Styled after the "TripsQueen · Royal Decree" Add Activity design. The design splits some
 * fields into several boxes (Date / Start / End, and Street / City, State / ZIP);
 * those boxes are combined here in the browser into the same startDatetime,
 * endDatetime and address values the API has always received.
 */

export const emptyActivityValues: ActivityForm = {
    name: '', mandatory: 'mandatory', startDatetime: '', endDatetime: '',
    description: '', location: '', address: '', cost: '', notes: '', lat: '', lng: '',
}

/** A trip date as YYYY-MM-DD. Trip dates are stored as UTC midnight. */
export function toDateString(date: Date): string {
    return date.toISOString().slice(0, 10)
}

/** A trip date for people to read, e.g. "Dec 1, 2026". */
export function formatTripDate(date: Date): string {
    return date.toLocaleDateString('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'})
}

/**
 * The date the Add form starts on: today when the trip is underway, otherwise
 * the trip's first day. Either way it falls inside the trip.
 */
export function defaultActivityDate(tripStart: string, tripEnd: string): string {
    const today = toDateString(new Date())
    return today >= tripStart && today <= tripEnd ? today : tripStart
}

/** The server-side check both actions make: a start or end that was filled in has to fall within the trip. */
export function isDuringTrip(form: Pick<ActivityForm, 'startDatetime' | 'endDatetime'>, trip: Trip): boolean {
    const tripStart = toDateString(trip.startDate)
    const tripEnd = toDateString(trip.endDate)
    return [form.startDatetime, form.endDatetime]
        .filter(Boolean)
        .every((dateTime) => dateTime.slice(0, 10) >= tripStart && dateTime.slice(0, 10) <= tripEnd)
}


// ── the address boxes: one saved address, shown as Street / City, State / ZIP ──

type AddressParts = { street: string, cityState: string, zip: string }

/** "905 Alarid St, Santa Fe, NM 87505" → street, "Santa Fe, NM", "87505". Anything unusual stays whole in Street. */
export function splitAddress(address: string): AddressParts {
    const oneLine = address.replace(/\s*\n\s*/g, ', ').trim()
    const match = oneLine.match(/^(.+?),\s*([^,]+,\s*[A-Za-z]{2})\.?(?:\s+(\d{5}(?:-\d{4})?))?$/)
    return match
        ? {street: match[1], cityState: match[2], zip: match[3] ?? ''}
        : {street: oneLine, cityState: '', zip: ''}
}

/** The reverse of splitAddress: "street, City, ST ZIP", skipping empty boxes. */
export function joinAddress({street, cityState, zip}: AddressParts): string {
    const cityLine = [cityState.trim(), zip.trim()].filter(Boolean).join(' ')
    return [street.trim(), cityLine].filter(Boolean).join(', ')
}


/** A guide's description, cut to a few sentences for the Description box. */
function shortDescription(text: string, maxLength = 400): string {
    if (text.length <= maxLength) return text
    const cut = text.slice(0, maxLength)
    const lastSentence = cut.lastIndexOf('. ')
    return lastSentence > maxLength / 3 ? cut.slice(0, lastSentence + 1) : `${cut.trimEnd()}…`
}


// ── the date and time boxes: Date + Start + End, saved as startDatetime and endDatetime ──

type When = { date: string, start: string, end: string }

function splitWhen(values: ActivityForm): When {
    return {
        date: (values.startDatetime || values.endDatetime).slice(0, 10),
        start: values.startDatetime.slice(11, 16),
        end: values.endDatetime.slice(11, 16),
    }
}

/**
 * What's wrong with the Date / Start / End boxes, or null when they can be saved.
 * The database keeps a date and a time together (startDatetime), so a date with
 * no start time, or a time with no date, would quietly be dropped on save.
 */
export function whenProblem({date, start, end}: When): string | null {
    if (!date && (start || end)) {
        return 'Pick a date for this time.'
    }
    if (date && !start) {
        return 'Add a start time to keep this date, or clear the date if it isn’t set yet.'
    }
    return null
}

/** "Sat, Oct 24 | 6:00 – 8:00 PM" for the itinerary preview. */
function describeWhen({date, start, end}: When): string {
    if (!date) {
        return 'Date not set'
    }
    const day = new Date(`${date}T00:00Z`).toLocaleDateString('en-US', {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric'})
    const time = (hhmm: string) => new Date(`1970-01-01T${hhmm}Z`).toLocaleTimeString('en-US', {timeZone: 'UTC', hour: 'numeric', minute: '2-digit'})
    const times = [start, end].filter(Boolean).map(time).join(' – ')
    return times ? `${day} · ${times}` : day
}


// ── Royal Decree styles ──

const labelClass = label
// the shared `input` look, without its border color, so a box with an error can turn royal red
const inputClass = "block w-full min-w-0 rounded-xl border-[1.5px] bg-white px-3.5 py-2.5 text-base text-navy placeholder:text-[#6b6f8f] focus:outline-none focus:ring-2 focus:ring-gold"
// each part of the form is an "article" of the decree: a navy rule on top, a small eyebrow and an italic Playfair title
const articleClass = "space-y-4 border-t-[1.5px] border-navy pt-5"
const articleEyebrowClass = "text-[11px] font-bold uppercase tracking-[0.18em] text-ruby"
const articleTitleClass = "font-display text-2xl font-bold italic text-navy"
const helperClass = "mt-1 text-xs text-bay"
const errorClass = "mt-1 text-sm font-medium text-ruby"

/** "Article I" and the article's title. */
function ArticleHeading({number, children}: { number: string, children: ReactNode }) {
    return (
        <div>
            <p className={articleEyebrowClass}>Article {number}</p>
            <h2 className={`mt-1 ${articleTitleClass}`}>{children}</h2>
        </div>
    )
}

// ── field helpers: every input shows its first error once it has been touched ──

function fieldError(field: AnyFieldApi): string | undefined {
    return field.state.meta.isTouched ? field.state.meta.errors[0]?.message : undefined
}

/** The props every text-like input and textarea shares. */
function inputProps(field: AnyFieldApi) {
    const error = fieldError(field)
    return {
        id: field.name,
        name: field.name,
        value: field.state.value as string,
        onBlur: field.handleBlur,
        onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => field.handleChange(event.target.value),
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? `${field.name}-error` : undefined,
        className: `${inputClass} ${error ? 'border-ruby' : 'border-navy'}`,
    }
}

function FieldError({field}: {field: AnyFieldApi}) {
    const error = fieldError(field)
    return error ? <p id={`${field.name}-error`} className={errorClass}>{error}</p> : null
}

/** A plain input for the combined boxes, which aren't fields of their own. */
function boxClass(hasError: boolean) {
    return `${inputClass} ${hasError ? 'border-ruby' : 'border-navy'}`
}


type ActivityFormPageProps = {
    trip: Trip,
    /** what the form starts with: empty values for Add, the saved activity for Edit */
    defaultValues: ActivityForm,
    /** the small capitals above the headline, e.g. "Add to the decree" */
    eyebrowText: string,
    /** the Playfair headline; wrap a word in <em className={emphasis}> */
    heading: ReactNode,
    intro: string,
    /** the words on the gold wax seal; keep them short */
    submitLabel: ReactNode,
    /** shown below the form, outside it: the Edit page's delete button */
    footer?: ReactNode,
    /** a place on this trip, so Location Name suggestions near it come first; null when there isn't one yet */
    searchNear: Coordinates | null,
    /** show "Need ideas?" above the form (the Add page, not Edit) */
    showIdeas?: boolean,
    /** ADDED: days that already have other activities, for the calendar's gems: "2027-03-12" -> 2 */
    activityDays?: Record<string, number>,
}

export function ActivityFormPage({trip, defaultValues, eyebrowText, heading, intro, submitLabel, footer, searchNear, showIdeas = false, activityDays = {}}: ActivityFormPageProps) {
    const fetcher = useFetcher<FormActionResponse>()
    const isSaving = fetcher.state !== 'idle'

    const form = useForm({
        defaultValues,
        validators: {onChange: ActivityFormSchema, onSubmit: ActivityFormSchema},
        onSubmit: async ({value}) => {
            // the action redirects to the trip on success
            await fetcher.submit(value, {method: 'post'})
        },
    })

    // what's typed in the split boxes; each change writes the combined value into the form
    const [when, setWhen] = useState<When>(() => splitWhen(defaultValues))
    const [addressParts, setAddressParts] = useState<AddressParts>(() => splitAddress(defaultValues.address))

    /** A place picked from the Location Name suggestions fills in the name, the address boxes and the map pin. */
    function pickPlace(place: PlaceSuggestion) {
        const parts = {street: place.street, cityState: place.cityState, zip: place.zip}
        setAddressParts(parts)
        form.setFieldValue('location', place.name)
        form.setFieldValue('address', joinAddress(parts))
        form.setFieldValue('lat', String(place.lat))
        form.setFieldValue('lng', String(place.lng))
    }

    /**
     * An idea from "Need ideas?" fills in the name, the location, the address and
     * its map pin, plus the description when that's still empty. Without a pin,
     * the address is looked up on save, as when it's typed by hand.
     */
    // ADDED: the description the last picked idea filled in, so picking another idea can replace it
    const ideaDescription = useRef<string | null>(null)

    function pickIdea(idea: TripIdea) {
        // the guide's address is just the street part; the destination stands in for City, State
        const parts = {street: idea.address, cityState: trip.destination?.trim() ?? '', zip: ''}
        setAddressParts(parts)
        form.setFieldValue('name', idea.name)
        form.setFieldValue('location', idea.name)
        form.setFieldValue('address', joinAddress(parts))
        form.setFieldValue('lat', idea.lat === null ? '' : String(idea.lat))
        form.setFieldValue('lng', idea.lng === null ? '' : String(idea.lng))
        // CHANGED: fill the description when it's empty OR still the one the previous idea filled in
        // (before, picking an idea with no description kept the previous idea's text).
        // A description the organizer typed or edited is never replaced.
        const current = form.getFieldValue('description').trim()
        if (!current || current === ideaDescription.current) {
            const next = shortDescription(idea.description)
            form.setFieldValue('description', next)
            ideaDescription.current = next.trim()
        }
    }

    const tripStart = toDateString(trip.startDate)
    const tripEnd = toDateString(trip.endDate)
    const tripDates = `${formatTripDate(trip.startDate)} – ${formatTripDate(trip.endDate)}`

    return (
        <RoyalPage>
            <Parchment>

                {/* ── the decree's heading, centered like the design ── */}
                <header className="flex flex-col items-center gap-3 text-center">
                    <p className={eyebrow}>{eyebrowText}</p>
                    <h1 className={`${headline} break-words text-4xl sm:text-5xl lg:text-[57px]`}>{heading}</h1>
                    <p className="max-w-xl text-[15px] text-bay">
                        <span className="font-bold">{trip.title}</span> · {intro} <span className="whitespace-nowrap">* Required</span>
                    </p>
                </header>

                <div className="my-8">
                    <GemDivider color="ruby"/>
                </div>

                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">

                    <div className="min-w-0 space-y-8">
                        {showIdeas && (
                            <NeedIdeas near={searchNear} destination={trip.destination} onPick={pickIdea}/>
                        )}

                        <form
                            className="space-y-8"
                            noValidate
                            onSubmit={(event) => {
                                event.preventDefault()
                                event.stopPropagation()
                                // a date with no start time (or the reverse) would be dropped on save:
                                // send the organizer to the box to fix instead of saving
                                if (whenProblem(when)) {
                                    document.getElementById(when.date ? 'activity-start' : 'activity-date')?.focus()
                                    return
                                }
                                void form.handleSubmit()
                            }}
                        >

                            {/* ── basic info ── */}
                            <section className={articleClass}>
                                <ArticleHeading number="I">The basics</ArticleHeading>

                                <form.Field name="name">
                                    {(field) => (
                                        <div>
                                            <label htmlFor={field.name} className={labelClass}>Activity Name *</label>
                                            <input type="text" placeholder="e.g., Family Welcome Dinner" {...inputProps(field)}/>
                                            <FieldError field={field}/>
                                        </div>
                                    )}
                                </form.Field>

                                {/* Mandatory / Optional as radio pills */}
                                <form.Field name="mandatory">
                                    {(field) => (
                                        <fieldset>
                                            <legend className={labelClass}>Activity Type *</legend>
                                            <div className="flex flex-wrap gap-3">
                                                {(['mandatory', 'optional'] as const).map((option) => {
                                                    const checked = field.state.value === option
                                                    return (
                                                        <label key={option}
                                                               className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-navy px-5 py-2 text-[15px] capitalize text-navy transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-ivory ${checked ? 'bg-bay font-bold text-white!' : 'bg-transparent font-medium hover:bg-navy/5'}`}>
                                                            <input
                                                                type="radio"
                                                                name={field.name}
                                                                value={option}
                                                                checked={checked}
                                                                onBlur={field.handleBlur}
                                                                onChange={() => field.handleChange(option)}
                                                                className="sr-only"
                                                            />
                                                            {/* the little radio dot from the design */}
                                                            <span aria-hidden="true"
                                                                  className="flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-navy bg-white">
                                                                {checked && <span className="h-2 w-2 rounded-full bg-white"/>}
                                                            </span>
                                                            {option}
                                                        </label>
                                                    )
                                                })}
                                            </div>
                                            <FieldError field={field}/>
                                        </fieldset>
                                    )}
                                </form.Field>

                                {/* Date + Start + End boxes, saved as startDatetime and endDatetime */}
                                <form.Field name="startDatetime">
                                    {(startField) => (
                                        <form.Field name="endDatetime">
                                            {(endField) => {
                                                const update = (changes: Partial<When>) => {
                                                    const next = {...when, ...changes}
                                                    setWhen(next)
                                                    startField.handleChange(next.date && next.start ? `${next.date}T${next.start}` : '')
                                                    endField.handleChange(next.date && next.end ? `${next.date}T${next.end}` : '')
                                                }
                                                // the box mix-up first (it's the one to fix first), then the schema's own checks
                                                const error = whenProblem(when) ?? fieldError(startField) ?? fieldError(endField)
                                                return (
                                                    <div>
                                                        {/* iOS Safari gives date/time inputs their own width; the added classes keep them inside the card */}
                                                        <div className="grid gap-3 sm:grid-cols-3">
                                                            <div>
                                                                <label htmlFor="activity-date" className={labelClass}>Date</label>
                                                                <input id="activity-date" type="date" min={tripStart} max={tripEnd}
                                                                       value={when.date}
                                                                       onBlur={startField.handleBlur}
                                                                       onChange={(event) => update({date: event.target.value})}
                                                                       className={`${boxClass(Boolean(error))} block w-full min-w-0 max-w-full appearance-none`}/>
                                                            </div>
                                                            <div>
                                                                <label htmlFor="activity-start" className={labelClass}>Start</label>
                                                                <input id="activity-start" type="time"
                                                                       value={when.start}
                                                                       onBlur={startField.handleBlur}
                                                                       onChange={(event) => update({start: event.target.value})}
                                                                       className={`${boxClass(Boolean(error))} block w-full min-w-0 max-w-full appearance-none`}/>
                                                            </div>
                                                            <div>
                                                                <label htmlFor="activity-end" className={labelClass}>End <span className="font-medium normal-case tracking-normal">(optional)</span></label>
                                                                <input id="activity-end" type="time"
                                                                       value={when.end}
                                                                       onBlur={endField.handleBlur}
                                                                       onChange={(event) => update({end: event.target.value})}
                                                                       className={`${boxClass(Boolean(error))} block w-full min-w-0 max-w-full appearance-none`}/>
                                                            </div>
                                                        </div>
                                                        {error
                                                            ? <p id="when-error" role="alert" className={errorClass}>{error}</p>
                                                            : <p className={helperClass}>Trip: {tripDates}. Leave End blank if there’s no set finish time.</p>}
                                                    </div>
                                                )
                                            }}
                                        </form.Field>
                                    )}
                                </form.Field>

                                <form.Field name="description">
                                    {(field) => (
                                        <div>
                                            <label htmlFor={field.name} className={labelClass}>Description (optional)</label>
                                            <textarea rows={2}
                                                      placeholder="What is this activity about?"
                                                      {...inputProps(field)}/>
                                            <FieldError field={field}/>
                                        </div>
                                    )}
                                </form.Field>
                            </section>

                            {/* ── location ── */}
                            <section className={articleClass}>
                                <ArticleHeading number="II">Where the court shall gather</ArticleHeading>
                                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                                    {/* the big location badge from the design (CHANGED: soft parchment, was lilac) */}
                                    <span aria-hidden="true"
                                          className="hidden sm:flex h-[110px] w-[110px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-navy bg-parchment">
                                        <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="#031136"
                                             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/>
                                            <circle cx="12" cy="10" r="2.5"/>
                                        </svg>
                                    </span>

                                    <div className="min-w-0 flex-1 space-y-4">
                                        <form.Field name="location">
                                            {(field) => (
                                                <div>
                                                    <label htmlFor={field.name} className={labelClass}>Location Name</label>
                                                    {/* suggests places as the organizer types; picking one fills in the address below */}
                                                    <PlaceSearchInput {...inputProps(field)}
                                                                      value={field.state.value}
                                                                      onChange={(value) => field.handleChange(value)}
                                                                      onPick={pickPlace}
                                                                      near={searchNear}
                                                                      destination={trip.destination}
                                                                      placeholder="Start typing a place, e.g., La Choza"/>
                                                    <p className={helperClass}>Pick a suggestion to fill in the address, or type it yourself.</p>
                                                    <FieldError field={field}/>
                                                </div>
                                            )}
                                        </form.Field>

                                        {/* Street / City, State / ZIP boxes, saved together as the one address the map uses */}
                                        <form.Field name="address">
                                            {(field) => {
                                                const update = (changes: Partial<AddressParts>) => {
                                                    const next = {...addressParts, ...changes}
                                                    setAddressParts(next)
                                                    field.handleChange(joinAddress(next))
                                                    // a hand-edited address may not match the picked place: look it up again on save
                                                    form.setFieldValue('lat', '')
                                                    form.setFieldValue('lng', '')
                                                }
                                                const error = fieldError(field)
                                                return (
                                                    <>
                                                        <div>
                                                            <label htmlFor="address-street" className={labelClass}>Street Address</label>
                                                            <input id="address-street" type="text" autoComplete="address-line1"
                                                                   placeholder="123 Main Street"
                                                                   value={addressParts.street}
                                                                   onBlur={field.handleBlur}
                                                                   onChange={(event) => update({street: event.target.value})}
                                                                   className={boxClass(Boolean(error))}/>
                                                        </div>
                                                        <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
                                                            <div>
                                                                <label htmlFor="address-city" className={labelClass}>City, State</label>
                                                                <input id="address-city" type="text"
                                                                       placeholder="Albuquerque, NM"
                                                                       value={addressParts.cityState}
                                                                       onBlur={field.handleBlur}
                                                                       onChange={(event) => update({cityState: event.target.value})}
                                                                       className={boxClass(Boolean(error))}/>
                                                            </div>
                                                            <div>
                                                                <label htmlFor="address-zip" className={labelClass}>ZIP</label>
                                                                <input id="address-zip" type="text" inputMode="numeric" autoComplete="postal-code"
                                                                       placeholder="87101"
                                                                       value={addressParts.zip}
                                                                       onBlur={field.handleBlur}
                                                                       onChange={(event) => update({zip: event.target.value})}
                                                                       className={boxClass(Boolean(error))}/>
                                                            </div>
                                                        </div>
                                                        {error
                                                            ? <p className="-mt-3 text-sm font-medium text-ruby">{error}</p>
                                                            : <p className="-mt-3 text-xs text-bay">Add the address to show a map on the activity page.</p>}
                                                    </>
                                                )
                                            }}
                                        </form.Field>
                                    </div>
                                </div>
                            </section>

                            {/* ── cost & logistics ── */}
                            <section className={articleClass}>
                                <ArticleHeading number="III">Cost &amp; logistics</ArticleHeading>

                                <form.Field name="cost">
                                    {(field) => (
                                        <div className="sm:max-w-[14rem]">
                                            <label htmlFor={field.name} className={labelClass}>Cost Per Person</label>
                                            <input type="number" min="0" step="0.01" placeholder="35.00" {...inputProps(field)}/>
                                            <p className={helperClass}>Leave blank if it’s free.</p>
                                            <FieldError field={field}/>
                                        </div>
                                    )}
                                </form.Field>

                                <form.Field name="notes">
                                    {(field) => (
                                        <div>
                                            <label htmlFor={field.name} className={labelClass}>Event Notes / What to Bring</label>
                                            <textarea rows={2}
                                                      placeholder="Casual attire. Parking is available near the entrance."
                                                      {...inputProps(field)}/>
                                            <FieldError field={field}/>
                                        </div>
                                    )}
                                </form.Field>
                            </section>

                            {/* ── buttons ── */}
                            <StatusMessage actionData={fetcher.data}/>

                            {/* an italic "cancel" link beside the gold wax seal that saves the activity */}
                            <div className="flex flex-wrap items-center justify-center gap-6 pt-2 sm:justify-end sm:gap-8">
                                <Link to={`/trip-itinerary/${trip.id}`}
                                      className="inline-flex min-h-11 items-center rounded-md px-2 font-display text-lg italic text-navy underline decoration-[1.5px] underline-offset-4 hover:text-bay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                                    cancel
                                </Link>

                                <form.Subscribe selector={(state) => state.canSubmit}>
                                    {(canSubmit) => (
                                        <WaxSealButton
                                            type="submit"
                                            disabled={!canSubmit || isSaving}
                                        >
                                            {isSaving ? 'Saving…' : submitLabel}
                                        </WaxSealButton>
                                    )}
                                </form.Subscribe>
                            </div>
                        </form>

                        {footer}
                    </div>

                    {/* ── side panel: the trip, a live preview of the itinerary card, and who can see it ── */}
                    <aside className="min-w-0 space-y-5 lg:sticky lg:top-24">
                        <div className={card}>
                            <p className={eyebrow}>The trip</p>
                            <p className="mt-1.5 break-words font-display text-[22px] font-semibold leading-tight text-navy">{trip.title}</p>
                            <p className="mt-1.5 text-sm text-navy">{tripDates} · {trip.destination}</p>
                            <p className={`mt-3 ${chip}`}>Your role: Organizer</p>
                        </div>

                        {/* ADDED: the trip's days in gold, days that already have activities with a gem,
                            and the date picked in the Date box circled. For looking only: it doesn't change the form */}
                        <form.Subscribe selector={(state) => (state.values.startDatetime || state.values.endDatetime).slice(0, 10)}>
                            {(pickedDate) => (
                                <RoyalCalendar
                                    startMonth={(pickedDate || tripStart).slice(0, 7)}
                                    ranges={[{start: tripStart, end: tripEnd, label: trip.title, tone: 'gold'}]}
                                    markedDays={activityDays}
                                    selected={pickedDate || undefined}
                                    legend={{gold: 'Trip days'}}
                                />
                            )}
                        </form.Subscribe>

                        <div className="rounded-2xl border-[1.5px] border-navy bg-parchment/50 p-5">
                            <h2 className={articleEyebrowClass}>As it shall appear</h2>
                            <form.Subscribe selector={(state) => state.values}>
                                {(values) => (
                                    <div className="mt-2 space-y-1 text-navy">
                                        <p className="text-sm text-bay">{describeWhen(when)}</p>
                                        <p className="break-words font-display text-[23px] font-semibold leading-tight">{values.name || 'Activity name'}</p>
                                        <p className="break-words text-sm">
                                            {values.mandatory === 'mandatory' ? 'Required' : 'Optional'}
                                            {values.location && ` · ${values.location}`}
                                        </p>
                                        <p className="text-sm">
                                            {values.cost && Number(values.cost) > 0 ? `$${Number(values.cost).toFixed(2)} per person` : 'Free'} · RSVP open
                                        </p>
                                    </div>
                                )}
                            </form.Subscribe>
                        </div>

                        <p className="font-display text-base italic leading-snug text-bay">
                            All accepted travelers may view this activity. Only the organizer may edit it.
                        </p>
                    </aside>
                </div>
            </Parchment>
        </RoyalPage>
    );
}
