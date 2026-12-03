import { supabase } from '@/lib/supabase';

/** Signs in with e-mail and password; the auth listener routes onward. */
export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

/**
 * Creates the account. Resolves to whether the e-mail must be confirmed first:
 * the project then returns no session yet. Otherwise the auth listener routes onward.
 */
export async function signUp(
  email: string,
  password: string,
): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}
