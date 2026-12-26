const VARIANTS = {
  development: { name: 'Ostensibly Dev', suffix: '.dev', scheme: 'watchlinedev' },
  preview: { name: 'Ostensibly Staging', suffix: '.staging', scheme: 'watchlinestaging' },
};

const IOS_PROMPTS_BY_DEVICE_LANGUAGE = { en: './locales/en.json', fr: './locales/fr.json' };

const POSTHOG_UPLOADS = [
  'posthog-react-native/expo',
  { uploadNativeSymbols: true, skipOnConflict: true, patchMainActivityNewIntent: false },
];

const withPostHogUploads = (config) =>
  process.env.HOG_PERSONAL_API_KEY
    ? { ...config, plugins: [...(config.plugins ?? []), POSTHOG_UPLOADS] }
    : config;

const withVariant = ({ config }) => {
  const localised = withPostHogUploads({ ...config, locales: IOS_PROMPTS_BY_DEVICE_LANGUAGE });
  const variant = VARIANTS[process.env.APP_VARIANT];
  if (!variant) return localised;
  return {
    ...localised,
    name: variant.name,
    extra: { ...config.extra, appVariant: process.env.APP_VARIANT },
    scheme: variant.scheme,
    ios: { ...config.ios, bundleIdentifier: config.ios.bundleIdentifier + variant.suffix },
    android: { ...config.android, package: config.android.package + variant.suffix },
  };
};

withVariant.VARIANTS = VARIANTS;
module.exports = withVariant;
