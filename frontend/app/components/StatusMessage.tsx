import type { FormActionResponse } from "~/utils/interfaces/FormActionResponse";

type StatusMessageProps = { actionData: FormActionResponse | undefined };

/**
 * Displays the result of a form action: indigo tint for success, gold for a warning
 * (it worked, with a catch), royal red for failure.
 * Renders nothing until the action has returned. A failure uses role="alert" so
 * a screen reader announces it right away; a success uses the quieter "status".
 */
export function StatusMessage(props: StatusMessageProps) {
    const { actionData } = props;

    if (!actionData) {
        return <></>;
    }

    const message = actionData.status.message ?? "an unexplained error occurred";
    // a warning (it worked, with a catch) is gold, and announced right away like a failure
    const colors = actionData.warning
        ? "bg-gold/15 border-gold-dark text-navy"
        : actionData.success
            ? "bg-bay/10 border-bay text-navy" /* CHANGED (restyle): indigo tint (was lilac) */
            : "bg-ruby/5 border-ruby text-ruby";

    return (
        <div role={actionData.success && !actionData.warning ? "status" : "alert"} className={`mt-4 rounded-xl border-[1.5px] p-4 text-sm font-medium ${colors}`}>
            {message}
        </div>
    );
}