// Dynamic config layered on top of app.json. APP_VARIANT gives each non-production build
// its own identity (name, bundle id / package, URL scheme), so the dev and staging builds
// live on-device alongside the TestFlight/production "Watchline". Without a variant, the
// build is the production app.
const VARIANTS = {
  development: { name: 'Watchline Dev', suffix: '.dev', scheme: 'watchlinedev' },
  preview: { name: 'Watchline Staging', suffix: '.staging', scheme: 'watchlinestaging' },
};

module.exports = ({ config }) => {
  const variant = VARIANTS[process.env.APP_VARIANT];
  if (!variant) return config;
  return {
    ...config,
    name: variant.name,
    // Distinct URL scheme so deep links target this build, not the production one (both
    // would otherwise claim "watchline://").
    scheme: variant.scheme,
    ios: { ...config.ios, bundleIdentifier: config.ios.bundleIdentifier + variant.suffix },
    android: { ...config.android, package: config.android.package + variant.suffix },
  };
};
