const VARIANTS = {
  development: { name: 'Watchline Dev', suffix: '.dev', scheme: 'watchlinedev' },
  preview: { name: 'Watchline Staging', suffix: '.staging', scheme: 'watchlinestaging' },
};

const withVariant = ({ config }) => {
  const variant = VARIANTS[process.env.APP_VARIANT];
  if (!variant) return config;
  return {
    ...config,
    name: variant.name,
    scheme: variant.scheme,
    ios: { ...config.ios, bundleIdentifier: config.ios.bundleIdentifier + variant.suffix },
    android: { ...config.android, package: config.android.package + variant.suffix },
  };
};

withVariant.VARIANTS = VARIANTS;
module.exports = withVariant;
