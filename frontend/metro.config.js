const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
// Dev bundles read .env files through a Metro require.context that ignores
// EXPO_NO_DOTENV; hiding them keeps the shell's EXPO_PUBLIC_* values in force.
if (process.env.EXPO_NO_DOTENV) {
  config.resolver.blockList = [...config.resolver.blockList, /\/\.env[^/]*$/];
}

module.exports = withNativeWind(config, {
  input: './global.css',
  // NativeWind defaults to 1rem = 14 on native, which would shrink every
  // spacing/typography utility ~12% relative to the web build and the 4px
  // scale these classes were mapped from.
  inlineRem: 16,
});
