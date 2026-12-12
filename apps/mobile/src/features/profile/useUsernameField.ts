import { useState } from 'react';

import { usernameErrorMessage } from '@/lib/i18n';

export interface UsernameField {
  username: string;
  /** Why the database refused the Username, to show under the field. */
  error: string | undefined;
  /** Takes what was typed, and forgets the last refusal. */
  onChangeText: (text: string) => void;
  /** Shows a Username another User holds as taken; throws any other failure on. */
  refuse: (error: unknown) => void;
}

/** The Username field of a screen that saves one: what is typed, and why it was refused. */
export function useUsernameField(initial = ''): UsernameField {
  const [username, setUsername] = useState(initial);
  const [error, setError] = useState<string>();
  return {
    username,
    error,
    onChangeText: (text) => {
      setUsername(text);
      setError(undefined);
    },
    refuse: (failure) => {
      const message = usernameErrorMessage(failure);
      if (!message) throw failure;
      setError(message);
    },
  };
}
