import type { ErrorComponentProps } from '@tanstack/react-router';

import { CrashPage } from '../routes/CrashPage';
import type { WebBuild } from './webBuild';

export function reportRenderErrors(report: (error: unknown) => void, build: WebBuild) {
  return {
    errorComponent: ({ reset }: ErrorComponentProps) => <CrashPage reset={reset} build={build} />,
    onCatch: (error: unknown) => report(error),
  };
}
