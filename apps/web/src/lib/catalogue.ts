import { createCatalogueFunctionProvider, oneCataloguePerLanguage } from '@watchline/client';

export const webCatalogues = (config: { supabaseUrl: string; anonKey: string }) =>
  oneCataloguePerLanguage((language) => createCatalogueFunctionProvider({ ...config, language }));
