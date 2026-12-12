import { useState } from 'react';

import { storedUsername } from '@watchline/domain';

import { usernameErrorMessage } from '@/lib/i18n';

export interface UsernameField {
  typed: string;
  username: string;
  error: string | undefined;
  onChangeText: (text: string) => void;
  refuse: (error: unknown) => void;
}

export function useUsernameField(initial = ''): UsernameField {
  const [typed, setTyped] = useState(initial);
  const [error, setError] = useState<string>();
  return {
    typed,
    username: storedUsername(typed),
    error,
    onChangeText: (text) => {
      setTyped(text);
      setError(undefined);
    },
    refuse: (failure) => {
      const message = usernameErrorMessage(failure);
      if (!message) throw failure;
      setError(message);
    },
  };
}
