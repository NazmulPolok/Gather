import { absoluteMediaUrl } from '@/api/media';
import { mapSession, mapUser } from '@/api/mappers';
import {
  passwordStrength,
  resetRequestSchema,
  resetSchema,
  signInSchema,
  signUpSchema,
} from '@/features/auth/schemas';
import { tokenExpiryMs } from '@/lib/jwt';
import { isSafeExternalUrl, isValidUsername } from '@/lib/links';

import { base64Url } from './jwtFixtures';

const valid = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  username: 'ada_l',
  email: 'ada@example.com',
  password: 'longenough1',
};

function firstIssue(result: {
  success: boolean;
  error?: { issues: { message: string }[] };
}): string | undefined {
  return result.error?.issues[0]?.message;
}

describe('sign in form', () => {
  it('requires a valid email and a password', () => {
    expect(signInSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(firstIssue(signInSchema.safeParse({ email: 'nope', password: 'x' }))).toMatch(
      /valid email/,
    );
    expect(firstIssue(signInSchema.safeParse({ email: '', password: 'x' }))).toMatch(
      /Enter your email/,
    );
    expect(firstIssue(signInSchema.safeParse({ email: 'a@b.co', password: '' }))).toMatch(
      /password/,
    );
  });
});

describe('sign up form (mirrors backend limits)', () => {
  it('accepts valid input', () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });
  it.each([
    ['username too short', { username: 'ab' }],
    ['username too long', { username: 'a'.repeat(25) }],
    ['username with dash', { username: 'ada-l' }],
    ['username with space', { username: 'ada l' }],
    ['empty first name', { firstName: '  ' }],
    ['name over 50', { lastName: 'x'.repeat(51) }],
    ['bad email', { email: 'ada@' }],
    ['short password', { password: '1234567' }],
    ['spaces-only password', { password: '        ' }],
    ['password over 128', { password: 'x'.repeat(129) }],
  ])('rejects %s', (_name, patch) => {
    expect(signUpSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});

describe('password reset forms', () => {
  it('needs an identifier of at least 3 characters', () => {
    expect(resetRequestSchema.safeParse({ identifier: 'ab' }).success).toBe(false);
    expect(resetRequestSchema.safeParse({ identifier: ' ada ' }).success).toBe(true);
  });
  it('needs a 6-digit numeric code and a valid new password', () => {
    expect(resetSchema.safeParse({ code: '123456', newPassword: 'longenough1' }).success).toBe(
      true,
    );
    expect(resetSchema.safeParse({ code: '12345', newPassword: 'longenough1' }).success).toBe(
      false,
    );
    expect(resetSchema.safeParse({ code: '12345a', newPassword: 'longenough1' }).success).toBe(
      false,
    );
    expect(resetSchema.safeParse({ code: '123456', newPassword: 'short' }).success).toBe(false);
  });
});

describe('passwordStrength', () => {
  it('grades by length and variety', () => {
    expect(passwordStrength('').score).toBe(0);
    expect(passwordStrength('abc').label).toBe('Too short');
    expect(passwordStrength('abcdefgh').label).toBe('Weak');
    expect(passwordStrength('Abcdefgh1234').score).toBeGreaterThanOrEqual(2);
    expect(passwordStrength('Abcdefgh1234!').label).toBe('Strong');
  });
});

describe('mappers', () => {
  const raw = {
    id: 7,
    email: 'a@b.co',
    first_name: 'A',
    last_name: 'B',
    username: 'ab',
    avatar_url: '/uploads/x.png',
  };
  it('maps snake_case users to camelCase with null defaults', () => {
    expect(mapUser(raw)).toEqual({
      id: 7,
      email: 'a@b.co',
      firstName: 'A',
      lastName: 'B',
      username: 'ab',
      avatarUrl: '/uploads/x.png',
      nickname: null,
    });
  });
  it('maps a token response and rejects malformed payloads', () => {
    expect(mapSession({ access_token: 't', user: raw }).accessToken).toBe('t');
    expect(() => mapSession({ access_token: '', user: raw })).toThrow();
    expect(() => mapSession({ user: raw })).toThrow();
  });
});

describe('absoluteMediaUrl', () => {
  it('prefixes relative upload paths and never passes local URIs through', () => {
    expect(absoluteMediaUrl('/uploads/a.png', 'http://api.test')).toBe(
      'http://api.test/uploads/a.png',
    );
    expect(absoluteMediaUrl('uploads/a.png', 'http://api.test')).toBe(
      'http://api.test/uploads/a.png',
    );
    expect(absoluteMediaUrl('https://cdn.test/a.png', 'http://api.test')).toBe(
      'https://cdn.test/a.png',
    );
    expect(absoluteMediaUrl('file:///data/a.png')).toBeNull();
    expect(absoluteMediaUrl('blob:abc')).toBeNull();
    expect(absoluteMediaUrl('preset:blue')).toBeNull();
    expect(absoluteMediaUrl(null)).toBeNull();
  });
});

describe('tokenExpiryMs', () => {
  it('reads exp from a JWT payload and rejects junk', () => {
    const payload = base64Url({ exp: 1_800_000_000 });
    expect(tokenExpiryMs(`h.${payload}.s`)).toBe(1_800_000_000_000);
    expect(tokenExpiryMs('nope')).toBeNull();
    expect(tokenExpiryMs('h.!!!.s')).toBeNull();
  });
});

describe('deep link validation', () => {
  it('accepts only backend-valid usernames', () => {
    expect(isValidUsername('ada_l')).toBe(true);
    expect(isValidUsername('ab')).toBe(false);
    expect(isValidUsername('../etc')).toBe(false);
    expect(isValidUsername(undefined)).toBe(false);
    expect(isValidUsername(['a'])).toBe(false);
  });
  it('opens only http, https and mailto links', () => {
    expect(isSafeExternalUrl('https://example.com/x')).toBe(true);
    expect(isSafeExternalUrl('mailto:a@b.co')).toBe(true);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeExternalUrl('not a url')).toBe(false);
  });
});
