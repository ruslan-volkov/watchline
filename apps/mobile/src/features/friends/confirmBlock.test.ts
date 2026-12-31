import { Alert, type AlertButton } from 'react-native';

import { confirmBlock } from './confirmBlock';

const alert = jest.spyOn(Alert, 'alert');
afterEach(() => alert.mockReset());

function answer(buttonText: string) {
  alert.mockImplementationOnce((_title, _message, buttons?: AlertButton[]) => {
    buttons?.find((b) => b.text === buttonText)?.onPress?.();
  });
}

describe('confirmBlock', () => {
  it('says what Blocking a Friend does, naming the person, before anything is sent', async () => {
    answer('Annuler');
    const block = jest.fn(() => Promise.resolve());

    await confirmBlock('marin', { isFriend: true }, block, jest.fn());

    expect(alert).toHaveBeenCalledWith(
      'Bloquer marin ?',
      'Vous ne serez plus amis. Aucun de vous deux ne pourra trouver l’autre, l’ajouter ni lui recommander un titre, ni voir son activité. marin n’en saura rien.',
      expect.anything(),
      expect.anything(),
    );
    expect(block).not.toHaveBeenCalled();
  });

  it('says nothing about ending a Friendship to someone who is not a Friend', async () => {
    answer('Annuler');

    await confirmBlock('marin', { isFriend: false }, jest.fn(), jest.fn());

    expect(alert).toHaveBeenCalledWith(
      'Bloquer marin ?',
      'Aucun de vous deux ne pourra trouver l’autre, l’ajouter ni lui recommander un titre, ni voir son activité. marin n’en saura rien.',
      expect.anything(),
      expect.anything(),
    );
  });

  it('Blocks once confirmed, then leaves the screen', async () => {
    answer('Bloquer');
    const block = jest.fn(() => Promise.resolve());
    const onBlocked = jest.fn();

    await confirmBlock('marin', { isFriend: true }, block, onBlocked);

    expect(block).toHaveBeenCalledTimes(1);
    expect(onBlocked).toHaveBeenCalledTimes(1);
  });

  it('stays on the screen, leaving the one failure alert to the app, when the Block fails', async () => {
    answer('Bloquer');
    const onBlocked = jest.fn();

    await confirmBlock(
      'marin',
      { isFriend: false },
      () => Promise.reject(new Error('offline')),
      onBlocked,
    );

    expect(alert).toHaveBeenCalledTimes(1);
    expect(onBlocked).not.toHaveBeenCalled();
  });
});
