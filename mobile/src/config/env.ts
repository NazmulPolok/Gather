import Constants from 'expo-constants';

import { checkApiUrl } from './apiUrl';

// EXPO_PUBLIC_* must be referenced statically so Metro can inline it.
const rawUrl = process.env.EXPO_PUBLIC_API_URL;
const variant = String(Constants.expoConfig?.extra?.appVariant ?? 'development');

const problems = checkApiUrl(rawUrl, variant);
if (problems.length > 0 || !rawUrl) {
  throw new Error(
    `Invalid app environment: ${problems.join('; ')}. ` +
      'Copy .env.example to .env and set EXPO_PUBLIC_API_URL.',
  );
}

export const env = { apiUrl: rawUrl.replace(/\/+$/, '') };
