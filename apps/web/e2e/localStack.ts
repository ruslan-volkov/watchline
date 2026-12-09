/** The local Supabase stack the journey runs against, from `supabase status -o env`
 *  (scripts/e2e-web.sh exports it). */
export function localStack(): { apiUrl: string; anonKey: string } {
  const apiUrl = process.env.API_URL;
  const anonKey = process.env.ANON_KEY;
  if (!apiUrl || !anonKey) {
    throw new Error(
      'Run the journey through apps/web/scripts/e2e-web.sh, which sets API_URL and ANON_KEY.',
    );
  }
  return { apiUrl, anonKey };
}
