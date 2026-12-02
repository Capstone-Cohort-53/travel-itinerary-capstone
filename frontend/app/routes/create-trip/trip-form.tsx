import {type ReactNode, useState} from "react";
import {Form, Link, useActionData, useBlocker, useNavigation} from "react-router";
import {formOptions, mergeForm, useForm, useSelector, useTransform} from "@tanstack/react-form-remix";
import {type NewTrip, NewTripSchema} from "~/utils/models/trip.model";
import {FieldError} from "~/components/FieldError";
import {StatusMessage} from "~/components/StatusMessage";
import type {handleTripForm} from "~/routes/create-trip/trip-form.server";
import {card, dangerButton, eyebrow, GemDivider, goldButton, headline, input, label, Parchment, RoyalPage, WaxSealButton} from "~/components/royal";
// ADDED: the royal calendar beside the form
import {type CalendarRange, RoyalCalendar} from "~/components/royal-calendar";
// ADDED (busy days): the Google Calendar card
import {BusyDaysCard} from "~/components/busy-days";

// The trip form shared by Create Trip and Edit Trip: the same fields, checks and look on both pages.
// This file runs in the browser; the action's half (handleTripForm) is in trip-form.server.ts.

// TripsQueen form styles (components/royal.tsx): Blue Bay capitals for labels, navy-outlined white boxes with a gold focus ring.
// 16px text keeps phones from zooming in on focus.
const labelClass = label;
const inputClass = `${input} text-base`;

export const emptyTrip: NewTrip = {title: "", destination: "", startDate: "", endDate: "", description: ""};

//STEP 5: form options shared by the browser (useForm) and the server (createServerValidate)
export const tripFormOpts = formOptions({
    defaultValues: emptyTrip,
    validators: {onChange: NewTripSchema},
});

type TripFormPageProps = {
    // the small spaced-out capitals above the headline, e.g. "A new decree"
    eyebrowText: string;
    // the Playfair headline; wrap a word or two in <em className={emphasis}>
    heading: ReactNode;
    // one short line under the headline
    intro?: string;
    defaultValues: NewTrip;
    // the words inside the wax seal: keep them short, e.g. <>Seal it<br/>Save<br/>trip</>
    submitLabel: ReactNode;
    // where "← back" and Cancel go
    backTo: string;
    backLabel: string;
    // shown beside the form on wide screens, under it on phones
    aside?: ReactNode;
    // ADDED: the user's other trips, shown on the calendar in indigo. When set, the calendar appears in the side column
    // and the dates being typed light up in gold as they're picked
    calendarTrips?: CalendarRange[];
    // ADDED: the month the calendar opens on before any start date is picked, "YYYY-MM"
    calendarMonth?: string;
    // ADDED (busy days): the Google client id. When set, a "Show my busy days" card appears beside the calendar
    googleClientId?: string | null;
};

export function TripFormPage({eyebrowText, heading, intro, defaultValues, submitLabel, backTo, backLabel, aside, calendarTrips, calendarMonth, googleClientId}: TripFormPageProps) {
    //STEP 9: create the form and merge in the action's result
    const actionData = useActionData<typeof handleTripForm>();
    // the action returns one of two shapes: tell them apart by a key only one has
    const serverFormState = actionData && "errorMap" in actionData ? actionData : {};
    const response = actionData && "success" in actionData ? actionData : undefined;

    const form = useForm({
        ...tripFormOpts,
        defaultValues,
        transform: useTransform((baseForm) => mergeForm(baseForm, serverFormState), [actionData]),
    });

    const formErrors = useSelector(form.store, (formState) => formState.errors);
    const serverErrors = formErrors.flatMap((error) => (Array.isArray(error) ? error : []));

    const navigation = useNavigation();
    const isSaving = navigation.state !== "idle";

    // ADDED (unsaved changes): the form is "dirty" when any field differs from where it started
    // (empty on Create Trip, the saved trip on Edit Trip). Typing something and deleting it again is not dirty.
    const formValues = useSelector(form.store, (formState) => formState.values);
    const isDirty = (Object.keys(defaultValues) as (keyof NewTrip)[]).some((field) => formValues[field] !== defaultValues[field]);

    // ADDED (unsaved changes): pause a move to another page while the form is dirty, then ask first.
    // Not while saving, and not for the form's own post (same page), so Save never triggers the question.
    // This only covers moving around inside the site; a refresh or closing the tab is not caught.
    const blocker = useBlocker(({currentLocation, nextLocation}) =>
        isDirty && !isSaving && currentLocation.pathname !== nextLocation.pathname);

    // ADDED (busy days): the days the user is busy on their Google Calendar. null until they ask to see them.
    // Kept only in this page's memory: a refresh forgets them, and nothing is saved anywhere
    const [busyDays, setBusyDays] = useState<string[] | null>(null);

    //STEP 11: hide the last result once the user starts editing again
    const [editedSince, setEditedSince] = useState<typeof actionData>();
    const visibleResponse = editedSince === actionData ? undefined : response;

    // ADDED: a side column when there's an aside or a calendar to show
    const hasSide = Boolean(aside) || calendarTrips !== undefined;

    return (
        <RoyalPage width={hasSide ? "max-w-5xl" : "max-w-3xl"}>
            <Parchment>
                <Link
                    to={backTo}
                    className="inline-flex min-h-11 items-center rounded-md text-sm font-bold text-bay hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                    ← {backLabel}
                </Link>

                {/* the decree's heading, centered like the design */}
                <header className="mt-2 flex flex-col items-center gap-3 text-center">
                    <p className={eyebrow}>{eyebrowText}</p>
                    <h1 className={`${headline} break-words text-4xl sm:text-5xl lg:text-[57px]`}>{heading}</h1>
                    {intro && <p className="max-w-xl text-base text-bay">{intro}</p>}
                </header>

                <div className="my-8">
                    <GemDivider color="ruby"/>
                </div>

                {/* CHANGED: the side column is 18rem (was 15rem) so the calendar's days fit */}
                <div className={`grid gap-8 lg:items-start ${hasSide ? "lg:grid-cols-[minmax(0,1fr)_18rem]" : ""}`}>
                <Form
                    method="post"
                    noValidate
                    className="min-w-0 space-y-5"
                    onChange={() => setEditedSince(actionData)}
                    onSubmit={(event) => {
                        form.handleSubmit();
                        if (!NewTripSchema.safeParse(form.state.values).success) {
                            event.preventDefault();
                        }
                    }}
                >
                    {serverErrors.map((error) => (
                        <p key={String(error)} role="alert" className="text-sm font-medium text-ruby">{String(error)}</p>
                    ))}

                    {/*STEP 10: one form.Field per input*/}
                    <form.Field name="title">
                        {(field) => (
                            <div>
                                <label htmlFor="title" className={labelClass}>Trip name</label>
                                <input
                                    type="text"
                                    id="title"
                                    name={field.name}
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(event) => field.handleChange(event.target.value)}
                                    placeholder="e.g., Weekend in Santa Fe"
                                    className={inputClass}
                                    aria-invalid={field.state.meta.isTouched && !field.state.meta.isValid}
                                    aria-describedby="title-error"
                                />
                                <FieldError id="title-error" meta={field.state.meta}/>
                            </div>
                        )}
                    </form.Field>

                    <form.Field name="destination">
                        {(field) => (
                            <div>
                                <label htmlFor="destination" className={labelClass}>Destination</label>
                                <input
                                    type="text"
                                    id="destination"
                                    name={field.name}
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(event) => field.handleChange(event.target.value)}
                                    placeholder="City or place"
                                    className={inputClass}
                                    aria-invalid={field.state.meta.isTouched && !field.state.meta.isValid}
                                    aria-describedby="destination-error"
                                />
                                <FieldError id="destination-error" meta={field.state.meta}/>
                            </div>
                        )}
                    </form.Field>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
                        <form.Field name="startDate">
                            {(field) => (
                                <div>
                                    <label htmlFor="startDate" className={labelClass}>Start date</label>
                                    <input
                                        type="date"
                                        id="startDate"
                                        name={field.name}
                                        value={field.state.value}
                                        onBlur={field.handleBlur}
                                        onChange={(event) => field.handleChange(event.target.value)}
                                        // iOS Safari gives date inputs their own width; these classes keep it inside the card
                                        className={`${inputClass} block w-full min-w-0 max-w-full appearance-none`}
                                        aria-invalid={field.state.meta.isTouched && !field.state.meta.isValid}
                                        aria-describedby="startDate-error"
                                    />
                                    <FieldError id="startDate-error" meta={field.state.meta}/>
                                </div>
                            )}
                        </form.Field>

                        <form.Field name="endDate">
                            {(field) => (
                                <div>
                                    <label htmlFor="endDate" className={labelClass}>End date</label>
                                    <input
                                        type="date"
                                        id="endDate"
                                        name={field.name}
                                        value={field.state.value}
                                        onBlur={field.handleBlur}
                                        onChange={(event) => field.handleChange(event.target.value)}
                                        // iOS Safari gives date inputs their own width; these classes keep it inside the card
                                        className={`${inputClass} block w-full min-w-0 max-w-full appearance-none`}
                                        aria-invalid={field.state.meta.isTouched && !field.state.meta.isValid}
                                        aria-describedby="endDate-error"
                                    />
                                    <FieldError id="endDate-error" meta={field.state.meta}/>
                                </div>
                            )}
                        </form.Field>
                    </div>

                    <form.Field name="description">
                        {(field) => (
                            <div>
                                <label htmlFor="description" className={labelClass}>Description</label>
                                <textarea
                                    id="description"
                                    name={field.name}
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(event) => field.handleChange(event.target.value)}
                                    placeholder="What is this trip about?"
                                    maxLength={360}
                                    rows={6}
                                    className={`${inputClass} leading-relaxed`}
                                    aria-invalid={field.state.meta.isTouched && !field.state.meta.isValid}
                                    aria-describedby="description-error"
                                />
                                <p className="mt-1 text-xs text-bay">{field.state.value.length}/360 characters</p>
                                <FieldError id="description-error" meta={field.state.meta}/>
                            </div>
                        )}
                    </form.Field>

                    {/* ADDED: on mobile the aside card (e.g. "Next up") shows here, after the fields and before the seal;
                        from lg up it stays in the side column instead */}
                    {aside && <div className="lg:hidden">{aside}</div>}

                    {/* an italic "cancel" link beside the gold wax seal that saves the trip */}
                    <div className="flex flex-wrap items-center justify-center gap-6 pt-2 sm:justify-end sm:gap-8">
                        <Link
                            to={backTo}
                            className="inline-flex min-h-11 items-center rounded-md px-2 font-display text-lg italic text-navy underline decoration-[1.5px] underline-offset-4 hover:text-bay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                        >
                            cancel
                        </Link>
                        <form.Subscribe selector={(formState) => formState.canSubmit}>
                            {(canSubmit) => (
                                <WaxSealButton
                                    type="submit"
                                    disabled={!canSubmit || isSaving}
                                >
                                    {isSaving ? <>Sealing…</> : submitLabel}
                                </WaxSealButton>
                            )}
                        </form.Subscribe>
                    </div>

                    <StatusMessage actionData={visibleResponse}/>
                </Form>

                {hasSide && (
                    <aside className="order-first min-w-0 space-y-4 lg:order-none">
                        {/* CHANGED: order-first puts this column above the form on mobile (calendar, then the form,
                            so the seal is the last thing); from lg up it goes back beside the form */}
                        {/* ADDED (busy days): ask Google Calendar for the user's busy days. CHANGED: above the calendar so it is seen
                            without scrolling */}
                        {googleClientId && (
                            <BusyDaysCard clientId={googleClientId} onChange={setBusyDays} shownCount={busyDays?.length ?? 0}/>
                        )}
                        {/* ADDED: the calendar follows the date boxes: this trip in gold as it's picked, other trips in indigo */}
                        {calendarTrips !== undefined && (
                            <form.Subscribe selector={(formState) => [formState.values.startDate, formState.values.endDate, formState.values.title] as const}>
                                {([startDate, endDate, title]) => {
                                    const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
                                    const thisTrip: CalendarRange[] = isDate(startDate)
                                        ? [{start: startDate, end: isDate(endDate) && endDate >= startDate ? endDate : startDate, label: title.trim() || "This trip", tone: "gold"}]
                                        : [];
                                    // ADDED (busy days): busy days that fall inside the trip dates typed so far
                                    const tripEnd = isDate(endDate) && endDate >= startDate ? endDate : startDate;
                                    const clashes = isDate(startDate) && busyDays ? busyDays.filter((day) => day >= startDate && day <= tripEnd) : [];
                                    return (
                                        <>
                                            <RoyalCalendar
                                                startMonth={isDate(startDate) ? startDate.slice(0, 7) : (calendarMonth ?? new Date().toISOString().slice(0, 7))}
                                                ranges={[...thisTrip, ...calendarTrips]}
                                                legend={{gold: "This trip", indigo: "Your other trips"}}
                                                busyDays={busyDays ?? []}
                                            />
                                            {/* ADDED (busy days): say it in words when the trip runs over a day they are busy */}
                                            {clashes.length > 0 && (
                                                <p role="status" className="rounded-xl border-[1.5px] border-ruby bg-white px-3 py-2 text-sm font-medium text-navy">
                                                    Heads up: you're busy on {clashes.map((day) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {timeZone: "UTC", month: "short", day: "numeric"})).join(" · ")} during this trip.
                                                </p>
                                            )}
                                        </>
                                    );
                                }}
                            </form.Subscribe>
                        )}
                        {/* CHANGED: hidden on mobile because the copy inside the form shows there */}
                        {aside && <div className="hidden lg:block">{aside}</div>}
                    </aside>
                )}
                </div>
            </Parchment>

            {/* ADDED (unsaved changes): shown when the user tries to leave with changes. Stay keeps the form;
                Leave goes on to the page they clicked. Escape works like Stay. */}
            {blocker.state === "blocked" && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-navy/70 p-4"
                    onKeyDown={(event) => {
                        if (event.key === "Escape") {
                            blocker.reset();
                        }
                    }}
                >
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="unsaved-title"
                        aria-describedby="unsaved-text"
                        className={`${card} w-full max-w-md`}
                    >
                        <h2 id="unsaved-title" className="font-display text-2xl font-extrabold text-navy">You have unsaved changes</h2>
                        <p id="unsaved-text" className="mt-2 text-base text-navy">If you leave now, what you typed will be lost.</p>
                        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                            <button type="button" onClick={() => blocker.proceed()} className={dangerButton}>
                                Leave without saving
                            </button>
                            {/* autoFocus: the safe choice is the one the keyboard lands on */}
                            <button type="button" autoFocus onClick={() => blocker.reset()} className={goldButton}>
                                Stay on this page
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </RoyalPage>
    );
}
