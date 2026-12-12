import { createContext, useContext } from 'react';

import type { PushRegistrationResult } from '@watchline/domain';
import { usePushRegistration } from './usePushRegistration';

const PushStatusContext = createContext<PushRegistrationResult | null>(null);

export function PushRegistrationProvider({ children }: { children: React.ReactNode }) {
  const status = usePushRegistration();
  return <PushStatusContext.Provider value={status}>{children}</PushStatusContext.Provider>;
}

export function usePushStatus(): PushRegistrationResult | null {
  return useContext(PushStatusContext);
}
