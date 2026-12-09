// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier/flat');

const EMOJI = '/\\p{Extended_Pictographic}/u';
const NO_EMOJI_MESSAGE =
  'No emoji in UI chrome. Use a vector Icon. Emoji are allowed only as user content in src/features/chat/emoji/**.';

module.exports = defineConfig([
  expoConfig,
  prettier,
  {
    ignores: ['dist/*', '.expo/*'],
  },
  {
    // Iconography standard: no emoji in source (see MOBILE_MASTER_PROMPT.md rule 8).
    files: ['src/**/*.{ts,tsx}', 'app.config.ts'],
    ignores: [
      'src/features/chat/emoji/**',
      'src/features/chat/productMarker.ts',
      'src/**/*.test.{ts,tsx}',
      'src/__tests__/**',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: `Literal[value=${EMOJI}]`, message: NO_EMOJI_MESSAGE },
        { selector: `TemplateElement[value.raw=${EMOJI}]`, message: NO_EMOJI_MESSAGE },
        { selector: `JSXText[value=${EMOJI}]`, message: NO_EMOJI_MESSAGE },
      ],
    },
  },
]);
