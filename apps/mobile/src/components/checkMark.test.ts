import { checkStaysFilled } from './checkMark';

describe('checkStaysFilled', () => {
  it('keeps the check filled when its Mark returns nothing', async () => {
    await expect(checkStaysFilled(() => undefined)).resolves.toBe(true);
  });

  it('keeps the check filled when the server accepts the Mark', async () => {
    await expect(checkStaysFilled(() => Promise.resolve({ ok: true }))).resolves.toBe(true);
  });

  it('un-fills the check when the server refuses the Mark', async () => {
    await expect(checkStaysFilled(() => Promise.reject(new Error('refused')))).resolves.toBe(false);
  });
});
