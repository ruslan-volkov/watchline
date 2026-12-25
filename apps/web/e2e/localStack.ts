export function localStack(): { apiUrl: string; anonKey: string } {
  const apiUrl = process.env.API_URL;
  const anonKey = process.env.ANON_KEY;
  if (!apiUrl || !anonKey) {
    throw new Error(
      'Run this through scripts/local-web/with-functions.sh, which sets API_URL and ANON_KEY.',
    );
  }
  return { apiUrl, anonKey };
}
