// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// react-native-maps has no web support. On web only, swap it for a small
// Leaflet-based shim with the same API subset the screens use.
// iOS/Android keep the real react-native-maps.
const WEB_MAPS_SHIM = path.resolve(__dirname, 'src/web/react-native-maps.web.tsx');
const upstreamResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === 'react-native-maps') {
    return { type: 'sourceFile', filePath: WEB_MAPS_SHIM };
  }
  return (upstreamResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
