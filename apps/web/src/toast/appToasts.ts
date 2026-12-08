import { createToasts } from './toasts';

/** The page's one set of toasts: the query cache and the pages raise them, the Toaster
 *  shows them. */
export const toasts = createToasts();
