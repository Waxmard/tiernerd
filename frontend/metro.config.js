const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
if (process.env.EXPO_NO_DOTENV) {
  config.resolver.blockList = [...config.resolver.blockList, /\/\.env[^/]*$/];
}

module.exports = withNativeWind(config, {
  input: './global.css',
  inlineRem: 16,
});
