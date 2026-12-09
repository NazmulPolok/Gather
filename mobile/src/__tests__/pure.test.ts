import { initialsOf } from '@/components/ui/Avatar';
import { confirmationMatches } from '@/components/ui/ConfirmSheet';

describe('confirmationMatches', () => {
  it('requires the exact phrase, ignoring surrounding spaces', () => {
    expect(confirmationMatches('my_page', 'my_page')).toBe(true);
    expect(confirmationMatches('  my_page ', 'my_page')).toBe(true);
    expect(confirmationMatches('My_page', 'my_page')).toBe(false);
    expect(confirmationMatches('', 'my_page')).toBe(false);
  });
});

describe('initialsOf', () => {
  it('uses first and last initials, uppercased', () => {
    expect(initialsOf('ada lovelace')).toBe('AL');
    expect(initialsOf('Grace Brewster Hopper')).toBe('GH');
    expect(initialsOf('single')).toBe('S');
    expect(initialsOf('   ')).toBe('?');
  });
});
