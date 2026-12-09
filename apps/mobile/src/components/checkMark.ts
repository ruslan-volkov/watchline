/** What a check runs when tapped. A check that the server may refuse returns its promise. */
export type CheckMark = () => undefined | Promise<unknown>;

/** Runs a check's Mark and says whether the check stays filled: it un-fills only when the
 *  returned promise rejects. A Mark that returns nothing keeps its fill, as before. */
export async function checkStaysFilled(mark: CheckMark): Promise<boolean> {
  try {
    await mark();
    return true;
  } catch {
    return false;
  }
}
