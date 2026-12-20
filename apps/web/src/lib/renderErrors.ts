import { ErrorComponent } from '@tanstack/react-router';

export function reportRenderErrors(report: (error: unknown) => void) {
  return { errorComponent: ErrorComponent, onCatch: (error: unknown) => report(error) };
}
