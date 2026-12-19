import { createCatalogueFunctionProvider, oneCataloguePerLanguage } from '@watchline/client';

export const webCatalogues = (config: {
  supabaseUrl: string;
  anonKey: string;
  analyticsConsent: () => boolean;
}) =>
  oneCataloguePerLanguage((language) => createCatalogueFunctionProvider({ ...config, language }));
