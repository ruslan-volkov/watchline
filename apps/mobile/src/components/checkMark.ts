export type CheckMark = () => undefined | Promise<unknown>;

export async function checkStaysFilled(mark: CheckMark): Promise<boolean> {
  try {
    await mark();
    return true;
  } catch {
    return false;
  }
}
