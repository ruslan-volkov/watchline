import { type Caller, type CallerOf, requireCaller } from '../_shared/caller.ts';
import { json } from '../_shared/http.ts';

export async function senderOf(
  req: Request,
  callerOf: CallerOf,
): Promise<{ sender: Caller } | { refusal: Response }> {
  const checked = await requireCaller(req, callerOf);
  if ('refusal' in checked) return checked;
  if (checked.caller.is_anonymous === true) return { refusal: json({ error: 'guest' }, 403) };
  return { sender: checked.caller };
}
