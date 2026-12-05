/**
 * ESLint rules every mini app must use. They turn the architecture rules into
 * lint errors: a mini app talks to the outside world only through the bridge.
 * (Same JS runtime as the host — this stops programming mistakes, not a
 * tampered bundle. The real gates are the host's review screen and backend.)
 */
module.exports = {
  files: ['src/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['host', 'host/*', '**/host/src/**', '**/mock-backend/**'],
            message: 'Mini app chỉ đi qua bridge của super-app-showcase-sdk.',
          },
          {
            group: ['auth/*', 'profile/*', 'transfer/*'],
            message: 'Mini app không import lẫn nhau.',
          },
          {
            group: ['super-app-showcase-sdk/*'],
            message: 'Chỉ import entry chính của super-app-showcase-sdk.',
          },
        ],
        paths: [
          {
            name: 'super-app-showcase-sdk',
            importNames: ['AuthContext', 'useAuth'],
            message: 'Dùng bridge.session.* thay cho AuthContext.',
          },
          {
            name: 'react-native',
            importNames: ['NativeModules', 'TurboModuleRegistry'],
            message: 'Native chỉ được gọi qua host.',
          },
          {
            name: '@react-native-async-storage/async-storage',
            message: 'Mini app không lưu dữ liệu trên máy.',
          },
        ],
      },
    ],
    'no-restricted-globals': [
      'error',
      {name: 'fetch', message: 'Gọi qua bridge.'},
      {name: 'XMLHttpRequest', message: 'Gọi qua bridge.'},
      {name: 'WebSocket', message: 'Gọi qua bridge.'},
    ],
  },
};
