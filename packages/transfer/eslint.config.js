const reactNativeConfig = require('@react-native/eslint-config/flat');
const reactNativeConfigWithoutFlow = reactNativeConfig.filter(
  config => !config.plugins?.['ft-flow'],
);

// Architecture rules: a mini app only talks to the outside through the bridge.
const miniAppRules = require('../sdk/lib/eslintMiniApp');

module.exports = [
  ...reactNativeConfigWithoutFlow,
  miniAppRules,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-shadow': 'error',
      'no-shadow': 'off',
      'no-undef': 'off',
    },
  },
];
