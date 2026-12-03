module.exports = (api) => {
  api.cache(true);
  // babel-preset-expo auto-includes the react-native-worklets plugin
  // when react-native-worklets (Reanimated 4's peer) is installed — no manual plugin entry needed.
  return {
    presets: ['babel-preset-expo'],
  };
};
