import type { ConfigContext, ExpoConfig } from 'expo/config';

type Variant = 'development' | 'preview' | 'production';

const VARIANT: Variant =
  (['development', 'preview', 'production'] as const).find((v) => v === process.env.APP_VARIANT) ??
  'development';

// Placeholder identifiers: MUST be replaced before any store build (see mobile/README.md).
const BASE_ID = 'com.example.gather';
const SUFFIX: Record<Variant, string> = {
  development: '.dev',
  preview: '.preview',
  production: '',
};
const NAME_SUFFIX: Record<Variant, string> = {
  development: ' (Dev)',
  preview: ' (Preview)',
  production: '',
};

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Gather${NAME_SUFFIX[VARIANT]}`,
  slug: 'gather',
  version: '0.1.0',
  orientation: 'portrait',
  scheme: 'gather',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  ios: {
    bundleIdentifier: `${BASE_ID}${SUFFIX[VARIANT]}`,
    supportsTablet: true,
  },
  android: {
    package: `${BASE_ID}${SUFFIX[VARIANT]}`,
    allowBackup: false,
    adaptiveIcon: {
      backgroundColor: '#eff6ff',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      'expo-audio',
      { microphonePermission: 'Gather uses the microphone only while you record a voice note.' },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Gather needs your photos so you can send them in chats.',
        cameraPermission: 'Gather needs the camera so you can take photos to send.',
      },
    ],
    [
      'expo-media-library',
      {
        savePhotosPermission: 'Gather saves photos and videos to your gallery when you ask it to.',
      },
    ],
    ['expo-video', { supportsPictureInPicture: true }],
    ['expo-notifications', { defaultChannel: 'default' }],
    'expo-sharing',
    [
      'expo-splash-screen',
      { backgroundColor: '#2563eb', image: './assets/images/splash-icon.png', imageWidth: 76 },
    ],
    // Cleartext HTTP is allowed only outside production (local backend over http).
    ['expo-build-properties', { android: { usesCleartextTraffic: VARIANT !== 'production' } }],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  // The EAS project id is needed to obtain push tokens. Set EAS_PROJECT_ID after `eas init` (see docs/PUSH_SETUP.md).
  extra: {
    appVariant: VARIANT,
    ...(process.env.EAS_PROJECT_ID ? { eas: { projectId: process.env.EAS_PROJECT_ID } } : {}),
  },
});
