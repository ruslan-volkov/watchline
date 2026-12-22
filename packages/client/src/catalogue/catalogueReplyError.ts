export type CatalogueReplyErrorKind = 'unexpected-reply' | 'http';

export class CatalogueReplyError extends Error {
  constructor(
    readonly kind: CatalogueReplyErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'CatalogueReplyError';
  }
}
