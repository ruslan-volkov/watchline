import { useCallback, useEffect, useState } from 'react';

import { type AgeCheckDeps, type AgeVerdict, checkAge } from './ageCheck';

export interface AgeCheck {
  verdict: AgeVerdict | null;
  retrying: boolean;
  retry: () => void;
}

export function useAgeCheck(deps: AgeCheckDeps): AgeCheck {
  const [verdict, setVerdict] = useState<AgeVerdict | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    let active = true;
    void checkAge(deps).then((next) => {
      if (active) setVerdict(next);
    });
    return () => {
      active = false;
    };
  }, [deps]);

  const retry = useCallback(() => {
    setRetrying(true);
    void checkAge(deps)
      .then(setVerdict)
      .finally(() => setRetrying(false));
  }, [deps]);

  return { verdict, retrying, retry };
}
