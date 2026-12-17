type Channel = { name: string; importance: number };
type Notifications = { setNotificationChannelAsync(id: string, channel: Channel): Promise<void> };

export const createChannel = (notifications: Notifications) =>
  notifications.setNotificationChannelAsync('default', {
    name: 'Notifications Watchline',
    importance: 4,
  });
