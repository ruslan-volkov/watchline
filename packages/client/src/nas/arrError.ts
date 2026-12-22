export type ArrErrorKind =
  | 'unreachable'
  | 'unauthorized'
  | 'wrong-app'
  | 'http'
  | 'unexpected-reply'
  | 'not-configured'
  | 'not-ready';

export class ArrError extends Error {
  constructor(
    readonly kind: ArrErrorKind,
    readonly detail?: string | number,
  ) {
    super(`Arr ${kind}${detail !== undefined ? ` ${detail}` : ''}`);
  }
}
