module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    // Jest cannot load the ESM build of lucide; use its CommonJS build (single icons are imported by path).
    '^lucide-react-native/icons/(.*)$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/icons/$1.js',
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  // Resolve Reanimated and Worklets to their JS (non-native) implementations.
  resolver: 'react-native-reanimated/jest/resolver',
  setupFiles: ['<rootDir>/jest.env.ts'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // Coverage gate for the modules every feature depends on (`npm run test:coverage`).
  collectCoverageFrom: [
    'src/lib/**/*.ts',
    'src/api/**/*.ts',
    'src/auth/**/*.ts',
    'src/config/**/*.ts',
    'src/realtime/**/*.ts',
    'src/features/shop/cartStore.ts',
    'src/features/chat/activeChat.ts',
    'src/features/feed/activeVideo.ts',
    '!src/api/types/**',
  ],
  coverageThreshold: {
    global: { statements: 85, branches: 80, functions: 85, lines: 85 },
  },
};
