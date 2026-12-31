import { askAlert } from '@/lib/alerts';
import { i18n } from '@/lib/i18n';

export async function confirmBlock(
  name: string,
  block: () => Promise<void>,
  onBlocked: () => void,
): Promise<void> {
  const confirmed = await askAlert(
    i18n.t('friend.blockTitle', { name }),
    i18n.t('friend.blockBody', { name }),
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
