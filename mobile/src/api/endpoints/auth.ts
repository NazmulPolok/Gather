import { mapSession, mapUser } from '../mappers';
import type { HttpClient } from '../http';
import type { AuthSession, AuthUser, SignUpInput } from '../types/auth';

export function createAuthApi(http: HttpClient) {
  return {
    signIn: async (email: string, password: string): Promise<AuthSession> =>
      mapSession(
        await http.request('/api/auth/login', {
          method: 'POST',
          auth: false,
          body: { email, password },
        }),
      ),

    signUp: async (input: SignUpInput): Promise<AuthSession> =>
      mapSession(
        await http.request('/api/auth/signup', {
          method: 'POST',
          auth: false,
          body: {
            first_name: input.firstName,
            last_name: input.lastName,
            username: input.username,
            email: input.email,
            password: input.password,
          },
        }),
      ),

    requestResetCode: (identifier: string) =>
      http.request<{ status: string; message: string }>('/api/auth/forgot-password/request-otp', {
        method: 'POST',
        auth: false,
        body: { email: identifier },
      }),

    resetPassword: async (
      identifier: string,
      code: string,
      newPassword: string,
    ): Promise<AuthSession> =>
      mapSession(
        await http.request('/api/auth/forgot-password/verify-otp', {
          method: 'POST',
          auth: false,
          body: { email: identifier, otp: code, new_password: newPassword },
        }),
      ),

    me: async (): Promise<AuthUser> => mapUser(await http.request('/api/auth/me')),

    refresh: async (): Promise<AuthSession> =>
      mapSession(await http.request('/api/auth/refresh', { method: 'POST' })),
  };
}

export type AuthApi = ReturnType<typeof createAuthApi>;
