import type { Status } from "~/utils/interfaces/Status";

/**
 * The outcome of the API call a form action made: whether the request worked,
 * plus the normalized Status (code, data, message) to display.
 *
 * warning: it worked, but with a catch the user needs to know about
 * (e.g. the invite was saved but its email couldn't be sent). Shown in gold instead of indigo.
 */
export type FormActionResponse = { success: boolean; status: Status; warning?: boolean };
