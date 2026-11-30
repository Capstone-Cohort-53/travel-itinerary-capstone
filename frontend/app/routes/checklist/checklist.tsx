import {useEffect} from "react";
import {Link, useFetcher} from "react-router";
import {useForm} from "@tanstack/react-form";
import {z} from "zod";
import type {Route} from "./+types/checklist";
import {endSession, requireSignedInUser} from "~/utils/session.server";
import {getTrip} from "~/utils/models/trip.model";
import {
    type ChecklistItem,
    deleteChecklistItem,
    getChecklist,
    NewChecklistItemSchema,
    postChecklistItem,
    putChecklistItem
} from "~/utils/models/checklist.model";
import type {FormActionResponse} from "~/utils/interfaces/FormActionResponse";
import {StatusMessage} from "~/components/StatusMessage";
import {FieldError} from "~/components/FieldError";
import {card, chip, emphasis, eyebrow, GemDivider, headline, input, label, outlineButton, Parchment, RoyalPage} from "~/components/royal";

// ADDED: the trip checklist ("Getting ready").
// Left: the signed-in traveler's private list (toothbrush, dog boarding): nobody else sees it.
// Right: the trip's shared list: everyone on the trip can add to it and check things off.

export function meta({}: Route.MetaArgs) {
    return [{title: "Getting Ready | TripsQueen"}];
}

// one-tap ideas for the private list; the ones already on it are hidden
const SUGGESTIONS = ["Toothbrush", "Toothpaste", "Phone charger", "Passport / ID", "Medications", "Pack bags", "Book flights", "Book pet boarding"];

export async function loader({request, params}: Route.LoaderArgs) {
    const user = await requireSignedInUser(request);
    const [tripResult, checklistResult] = await Promise.all([getTrip(params.tripId, user), getChecklist(params.tripId, user)]);

    // the API no longer knows this user: its session ended before ours did
    if (tripResult.status.status === 401 || tripResult.status.status === 403) {
        throw await endSession(request);
    }
    if (tripResult.trip === null) {
        throw new Response(null, {status: 404, statusText: "This trip could not be found, or you are not on it."});
    }

    return {
        trip: {id: tripResult.trip.id, title: tripResult.trip.title, destination: tripResult.trip.destination},
        mine: checklistResult.items.filter((item) => !item.shared),
        shared: checklistResult.items.filter((item) => item.shared),
        myProfileId: user.profile.id,
        isOwner: tripResult.trip.ownerId === user.profile.id,
        message: checklistResult.status.status === 200 ? null : checklistResult.status.message,
    };
}

// what each button sends: which action, plus what that action needs
const ActionSchema = z.discriminatedUnion("intent", [
    z.object({intent: z.literal("add"), shared: z.enum(["true", "false"]), name: NewChecklistItemSchema.shape.name}),
    z.object({intent: z.literal("toggle"), itemId: z.uuidv7(), name: z.string().min(1), done: z.enum(["true", "false"])}),
    z.object({intent: z.literal("delete"), itemId: z.uuidv7()}),
]);

// add, check off / uncheck, or remove one item. The page reloads its lists afterwards on its own
export async function action({request, params}: Route.ActionArgs): Promise<FormActionResponse | Response> {
    const user = await requireSignedInUser(request);
    const result = ActionSchema.safeParse(Object.fromEntries(await request.formData()));
    if (!result.success) {
        return {success: false, status: {status: 400, data: null, message: result.error.issues[0].message}};
    }
    const data = result.data;

    const status = data.intent === "add"
        ? await postChecklistItem(params.tripId, data.name.trim(), data.shared === "true", user)
        : data.intent === "toggle"
            ? await putChecklistItem(params.tripId, {id: data.itemId, name: data.name, done: data.done === "true"}, user)
            : await deleteChecklistItem(params.tripId, data.itemId, user);

    if (status.status === 401) {
        return await endSession(request);
    }
    const success = status.status === 200 || status.status === 201;
    return {success, status: success ? {...status, message: null} : status};
}


export default function Checklist({loaderData}: Route.ComponentProps) {
    const {trip, mine, shared, myProfileId, isOwner, message} = loaderData;
    const onMyList = new Set(mine.map((item) => item.name.toLowerCase()));

    return (
        <RoyalPage>
            <Parchment>
                <Link to={`/trip-itinerary/${trip.id}`}
                      className="inline-flex min-h-11 items-center rounded-md text-sm font-bold text-bay hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                    ← Back to trip
                </Link>

                <header className="mt-2 flex flex-col items-center gap-3 text-center">
                    <p className={eyebrow}>Getting ready</p>
                    <h1 className={`${headline} break-words text-4xl sm:text-5xl`}>
                        Ready for <em className={emphasis}>{trip.destination}</em>
                    </h1>
                    <p className="max-w-xl text-base text-bay">
                        Everything to do and pack before <strong className="text-navy">{trip.title}</strong>.
                    </p>
                </header>

                <div className="my-8">
                    <GemDivider color="pink"/>
                </div>

                {message && (
                    <p role="alert" className="mb-6 rounded-2xl border-[1.5px] border-royal-red bg-white p-4 font-medium text-royal-red">{message}</p>
                )}

                {/* phones: one list under the other. Wide screens: side by side */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <ChecklistCard
                        shared={false}
                        title="My checklist"
                        note="🔒 Only you can see this list."
                        items={mine}
                        myProfileId={myProfileId}
                        isOwner={isOwner}
                        placeholder="e.g., Book dog boarding"
                        suggestions={SUGGESTIONS.filter((suggestion) => !onMyList.has(suggestion.toLowerCase()))}
                    />
                    <ChecklistCard
                        shared={true}
                        title="Shared with the court"
                        note="👑 Everyone on this trip can add to this list and check things off."
                        items={shared}
                        myProfileId={myProfileId}
                        isOwner={isOwner}
                        placeholder="e.g., Bring sunscreen to share"
                        suggestions={[]}
                    />
                </div>
            </Parchment>
        </RoyalPage>
    );
}


type ChecklistCardProps = {
    shared: boolean;
    title: string;
    note: string;
    items: ChecklistItem[];
    myProfileId: string;
    isOwner: boolean;
    placeholder: string;
    suggestions: string[];
};

/** One list: a progress count, the items, and a box to add more. */
function ChecklistCard({shared, title, note, items, myProfileId, isOwner, placeholder, suggestions}: ChecklistCardProps) {
    const doneCount = items.filter((item) => item.done).length;
    const headingId = shared ? "shared-heading" : "mine-heading";

    return (
        <section aria-labelledby={headingId} className={`${card} flex min-w-0 flex-col gap-4 bg-white sm:p-6`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h2 id={headingId} className="font-display text-2xl font-bold italic text-navy">{title}</h2>
                    <p className="mt-1 text-sm text-bay">{note}</p>
                </div>
                {items.length > 0 && (
                    <span className={`${chip} shrink-0 whitespace-nowrap ${doneCount === items.length ? "bg-gold!" : ""}`}>
                        {doneCount} of {items.length} done
                    </span>
                )}
            </div>

            {items.length === 0 ? (
                <p className="rounded-2xl border-[1.5px] border-dashed border-navy/40 p-4 text-bay">
                    {shared ? "Nothing on the shared list yet." : "Your list is empty. Add your first item below."}
                </p>
            ) : (
                <ul className="flex flex-col gap-2">
                    {items.map((item) => (
                        <ChecklistRow key={item.id} item={item} shared={shared}
                                      canDelete={item.profileId === myProfileId || isOwner}/>
                    ))}
                </ul>
            )}

            <AddItemForm shared={shared} placeholder={placeholder} suggestions={suggestions}/>
        </section>
    );
}


/** One item: a checkbox to check it off, and a remove button for whoever may remove it. */
function ChecklistRow({item, shared, canDelete}: { item: ChecklistItem, shared: boolean, canDelete: boolean }) {
    const fetcher = useFetcher<FormActionResponse>();

    // show the new state right away, before the server answers
    const pendingIntent = fetcher.formData?.get("intent");
    const done = pendingIntent === "toggle" ? fetcher.formData?.get("done") === "true" : item.done;
    if (pendingIntent === "delete") return null;

    const checkboxId = `item-${item.id}`;
    return (
        <li className="rounded-xl border-[1.5px] border-navy/20 bg-parchment px-3 py-2">
            <div className="flex items-center gap-3">
                <input
                    type="checkbox"
                    id={checkboxId}
                    checked={done}
                    onChange={(event) => fetcher.submit(
                        {intent: "toggle", itemId: item.id, name: item.name, done: String(event.target.checked)},
                        {method: "post"},
                    )}
                    className="h-5 w-5 shrink-0 cursor-pointer accent-navy"
                />
                <label htmlFor={checkboxId} className="min-w-0 flex-1 cursor-pointer py-1">
                    <span className={`block break-words text-[15px] ${done ? "text-bay line-through" : "text-navy"}`}>{item.name}</span>
                    {/* on the shared list, who added it and who checked it off */}
                    {shared && (
                        <span className="block text-xs text-bay">
                            Added by {item.addedByName}{done && item.doneByName && <> · ✓ {item.doneByName}</>}
                        </span>
                    )}
                </label>
                {canDelete && (
                    <button
                        type="button"
                        onClick={() => fetcher.submit({intent: "delete", itemId: item.id}, {method: "post"})}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-bay hover:bg-royal-red/10 hover:text-royal-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                    >
                        <span aria-hidden="true">×</span>
                        <span className="sr-only">Remove {item.name}</span>
                    </button>
                )}
            </div>
            {fetcher.data && !fetcher.data.success && <StatusMessage actionData={fetcher.data}/>}
        </li>
    );
}


/** The "add an item" box under a list, plus one-tap suggestions on the private list. */
function AddItemForm({shared, placeholder, suggestions}: { shared: boolean, placeholder: string, suggestions: string[] }) {
    const fetcher = useFetcher<FormActionResponse>();
    const isAdding = fetcher.state !== "idle";
    const inputId = shared ? "new-shared-item" : "new-my-item";

    const form = useForm({
        defaultValues: {name: ""},
        validators: {onSubmit: NewChecklistItemSchema},
        onSubmit: async ({value}) => {
            await fetcher.submit({intent: "add", shared: String(shared), name: value.name}, {method: "post"});
        },
    });

    // clear the box once the item is saved, ready for the next one
    useEffect(() => {
        if (fetcher.state === "idle" && fetcher.data?.success) form.reset();
    }, [fetcher.state, fetcher.data, form]);

    const addSuggestion = (name: string) => fetcher.submit({intent: "add", shared: String(shared), name}, {method: "post"});

    return (
        <div className="mt-auto flex flex-col gap-3 border-t-[1.5px] border-mist pt-4">
            <form
                noValidate
                className="flex flex-col gap-2 sm:flex-row sm:items-start"
                onSubmit={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    void form.handleSubmit();
                }}
            >
                <form.Field name="name">
                    {(field) => (
                        <div className="min-w-0 flex-1">
                            <label htmlFor={inputId} className="sr-only">{shared ? "Add to the shared list" : "Add to my checklist"}</label>
                            <input
                                type="text"
                                id={inputId}
                                name={field.name}
                                value={field.state.value}
                                onBlur={field.handleBlur}
                                onChange={(event) => field.handleChange(event.target.value)}
                                placeholder={placeholder}
                                maxLength={255}
                                className={`${input} text-base`}
                                aria-invalid={!field.state.meta.isValid}
                                aria-describedby={`${inputId}-error`}
                            />
                            <FieldError id={`${inputId}-error`} meta={field.state.meta}/>
                        </div>
                    )}
                </form.Field>
                <button type="submit" disabled={isAdding} className={`${outlineButton} shrink-0`}>
                    {isAdding ? "Adding…" : "+ Add"}
                </button>
            </form>

            {suggestions.length > 0 && (
                <div>
                    <p className={label}>Quick add</p>
                    <div className="flex flex-wrap gap-2">
                        {suggestions.map((suggestion) => (
                            <button key={suggestion} type="button" disabled={isAdding}
                                    onClick={() => addSuggestion(suggestion)}
                                    className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-navy bg-white px-4 text-sm font-medium text-navy hover:bg-lilac/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-60">
                                + {suggestion}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {fetcher.data && !fetcher.data.success && <StatusMessage actionData={fetcher.data}/>}
        </div>
    );
}
