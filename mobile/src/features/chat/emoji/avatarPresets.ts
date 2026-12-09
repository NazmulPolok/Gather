// Preset avatars are user content stored on the server as "preset:<name>". Same set and colors as the web
// app (frontend/src/api/client.ts). Emoji and brand-neutral pastel colors are exempt from the token rules.
export type AvatarPreset = { id: string; label: string; emoji: string; bg: string; color: string };

export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  { id: 'preset:fox', label: 'Fox', emoji: '🦊', bg: '#feeed9', color: '#c25816' },
  { id: 'preset:panda', label: 'Panda', emoji: '🐼', bg: '#e8f3ea', color: '#2b5f3a' },
  { id: 'preset:lion', label: 'Lion', emoji: '🦁', bg: '#fff2d6', color: '#aa7119' },
  { id: 'preset:robot', label: 'Robot', emoji: '🤖', bg: '#e2f2f7', color: '#1e6884' },
  { id: 'preset:ninja', label: 'Ninja', emoji: '🥷', bg: '#efe8f7', color: '#5f358a' },
  { id: 'preset:astronaut', label: 'Astronaut', emoji: '🚀', bg: '#e4edf7', color: '#275283' },
  { id: 'preset:cat', label: 'Cat', emoji: '🐱', bg: '#fbe7ea', color: '#a0314b' },
  { id: 'preset:wizard', label: 'Wizard', emoji: '🧙', bg: '#f2e8fc', color: '#6d2db2' },
  { id: 'preset:bear', label: 'Bear', emoji: '🐻', bg: '#f5ebe3', color: '#7a4e2f' },
  { id: 'preset:tiger', label: 'Tiger', emoji: '🐯', bg: '#fdeee2', color: '#b3561a' },
  { id: 'preset:owl', label: 'Owl', emoji: '🦉', bg: '#e5f1f0', color: '#2a6a66' },
  { id: 'preset:frog', label: 'Frog', emoji: '🐸', bg: '#ebf5e7', color: '#38732e' },
];

export function getAvatarPreset(id: string | null | undefined): AvatarPreset | undefined {
  return id ? AVATAR_PRESETS.find((p) => p.id === id) : undefined;
}
