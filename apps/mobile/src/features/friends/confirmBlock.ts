import { askAlert } from '@/lib/alerts';
import { i18n } from '@/lib/i18n';

export interface BlockedPerson {
  isFriend: boolean;
}

function blockBody(name: string, { isFriend }: BlockedPerson): string {
  const body = i18n.t('friend.blockBody', { name });
  return isFriend ? `${i18n.t('friend.blockEndsFriendship')} ${body}` : body;
}

export async function confirmBlock(
  name: string,
  person: BlockedPerson,
  block: () => Promise<void>,
  onBlocked: () => void,
): Promise<void> {
  const confirmed = await askAlert(
    i18n.t('friend.blockTitle', { name }),
    blockBody(name, person),
    [
      { text: i18n.t('common.cancel'), style: 'cancel', value: false },
      { text: i18n.t('friend.block'), style: 'destructive', value: true },
    ],
    { value: false },
  );
  if (!confirmed) return;
  try {
    await block();
  } catch {
    return;
  }
  onBlocked();
}
