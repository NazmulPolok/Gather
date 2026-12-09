import { ApiError, parseErrorBody, userMessage } from '@/api/errors';
import { applyApiError } from '@/features/auth/useFormErrors';

describe('parseErrorBody', () => {
  it('reads a plain string detail', () => {
    expect(parseErrorBody({ detail: 'Nope' })).toEqual({ message: 'Nope', fieldErrors: {} });
  });
  it('keeps the first error per field and strips the pydantic prefix', () => {
    const out = parseErrorBody({
      detail: [
        { loc: ['body', 'password'], msg: 'Value error, Password cannot contain only spaces' },
        { loc: ['body', 'password'], msg: 'second' },
      ],
    });
    expect(out.fieldErrors).toEqual({ password: 'Password cannot contain only spaces' });
  });
  it('maps snake_case fields to camelCase', () => {
    expect(
      parseErrorBody({ detail: [{ loc: ['body', 'new_password'], msg: 'short' }] }).fieldErrors,
    ).toEqual({ newPassword: 'short' });
  });
  it('tolerates junk bodies', () => {
    expect(parseErrorBody(undefined).message).toBeUndefined();
    expect(parseErrorBody({ detail: 5 }).message).toBeUndefined();
  });
});

describe('userMessage', () => {
  const http = (status: number, message = 'boom', retryAfter?: number) =>
    new ApiError({ status, code: 'http', message, retryAfter });
  it('gives actionable copy per failure kind', () => {
    expect(userMessage(new ApiError({ status: 0, code: 'network', message: 'x' }))).toMatch(
      /Check your connection/,
    );
    expect(userMessage(new ApiError({ status: 0, code: 'timeout', message: 'x' }))).toMatch(
      /too long/,
    );
    expect(userMessage(http(429, 'x', 30))).toBe('Too many attempts. Try again in 30 seconds.');
    expect(userMessage(http(500))).toMatch(/our side/);
    expect(userMessage(http(401, 'Incorrect email or password'))).toBe(
      'Incorrect email or password',
    );
    expect(userMessage(new Error('anything'))).toMatch(/Something went wrong/);
  });
});

describe('applyApiError', () => {
  it('puts field errors on known fields and returns no form message', () => {
    const setError = jest.fn();
    const error = new ApiError({
      status: 422,
      code: 'http',
      message: 'm',
      fieldErrors: { username: 'taken' },
    });
    expect(applyApiError(error, setError, ['username', 'email'])).toBeNull();
    expect(setError).toHaveBeenCalledWith('username', { type: 'server', message: 'taken' });
  });
  it('shows the server message for a duplicate account (409)', () => {
    const error = new ApiError({
      status: 409,
      code: 'http',
      message: 'That email address or username is already in use',
    });
    expect(applyApiError(error, jest.fn(), ['email'])).toBe(
      'That email address or username is already in use',
    );
  });
  it('falls back to friendly copy when no field matches', () => {
    const error = new ApiError({ status: 0, code: 'network', message: 'x' });
    expect(applyApiError(error, jest.fn(), ['email'])).toMatch(/Check your connection/);
  });
});
