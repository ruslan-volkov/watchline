import type { Notify } from '../_shared/notify';
import { sendNudge, sendRecommendation } from './send';

const copy = {
  text: {
    fr: { title: '@lea te recommande Dune', body: 'Un titre à ajouter à ta liste ?' },
    en: { title: '@lea recommends Dune', body: 'Something to add to your list?' },
  },
};

describe('sendRecommendation', () => {
  it('sends the wording to the recipients as a Recommendation', async () => {
    const notify = jest.fn<ReturnType<Notify>, Parameters<Notify>>(async () => ({
      sent: 2,
      failed: 0,
      forgotten: 0,
    }));

    await sendRecommendation(notify, ['friend-1', 'friend-2'], copy);

    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(['friend-1', 'friend-2'], 'recommendation', copy);
  });

  it('logs a failure instead of passing it on to the sender', async () => {
    const failure = new Error('push_recipients failed: timeout');
    const notify: Notify = async () => {
      throw failure;
    };
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(sendRecommendation(notify, ['friend-1'], copy)).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/^recommend-media: .*push_recipients failed: timeout/),
    );
    log.mockRestore();
  });
});

describe('sendNudge', () => {
  const nudge = {
    text: {
      fr: { title: '@lea te relance pour Dune', body: 'Tu y as jeté un œil ?' },
      en: { title: '@lea nudged you about Dune', body: 'Did you take a look?' },
    },
  };
  const sent = async () => ({ sent: 1, failed: 0, forgotten: 0 });

  it('sends the Nudge to the recipient as a Recommendation', async () => {
    const notify = jest.fn<ReturnType<Notify>, Parameters<Notify>>(sent);

    await sendNudge(notify, { recipient_id: 'friend-1', inbox: { dismissed_at: null } }, nudge);

    expect(notify).toHaveBeenCalledWith(['friend-1'], 'recommendation', nudge);
  });

  it('sends nothing for a Recommendation the recipient marked Not for Me', async () => {
    const notify = jest.fn<ReturnType<Notify>, Parameters<Notify>>(sent);
    const rec = { recipient_id: 'friend-1', inbox: { dismissed_at: '2026-11-29T10:00:00Z' } };

    await sendNudge(notify, rec, nudge);

    expect(notify).not.toHaveBeenCalled();
  });
});
