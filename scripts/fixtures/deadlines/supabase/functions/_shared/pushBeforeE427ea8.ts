const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export async function send(messages: unknown[]) {
  const response = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  return response.json();
}
