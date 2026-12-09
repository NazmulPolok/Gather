import { mapSession } from '../mappers';
import {
  mapFriendRequests,
  mapNotificationFeed,
  mapProfile,
  mapPublicUsers,
  mapSettings,
  toFriendStatus,
} from '../socialMappers';
import type { HttpClient } from '../http';
import type { AuthSession } from '../types/auth';
import type { FriendStatus, UserSettings } from '../types/social';

const post = <T>(http: HttpClient, path: string) => http.request<T>(path, { method: 'POST' });

export function createSocialApi(http: HttpClient) {
  const status = async (path: string, method: 'POST' | 'DELETE' = 'POST'): Promise<FriendStatus> =>
    toFriendStatus((await http.request<{ status: string }>(path, { method })).status);

  return {
    friends: async () => mapPublicUsers(await http.request('/api/friends')),
    requests: async () => mapFriendRequests(await http.request('/api/friends/requests')),
    recommendations: async (limit = 10) =>
      mapPublicUsers(await http.request(`/api/auth/recommendations?limit=${limit}`)),
    blocked: async () => mapPublicUsers(await http.request('/api/friends/blocked')),

    sendRequest: (id: number) => status(`/api/friends/request/${id}`),
    accept: (id: number) => status(`/api/friends/accept/${id}`),
    decline: (id: number) => status(`/api/friends/decline/${id}`),
    cancel: (id: number) => status(`/api/friends/cancel/${id}`, 'DELETE'),
    unfriend: (id: number) => status(`/api/friends/unfriend/${id}`),
    block: (id: number) => status(`/api/friends/block/${id}`),
    unblock: (id: number) => status(`/api/friends/unblock/${id}`),

    profile: async (username: string) =>
      mapProfile(await http.request(`/api/auth/users/${encodeURIComponent(username)}/profile`)),
    userFriends: async (username: string) =>
      mapPublicUsers(await http.request(`/api/friends/user/${encodeURIComponent(username)}`)),
    updateProfile: (patch: { nickname?: string | null; avatarUrl?: string | null }) =>
      http.request<unknown>('/api/auth/profile', {
        method: 'PATCH',
        body: {
          ...('nickname' in patch ? { nickname: patch.nickname } : {}),
          ...('avatarUrl' in patch ? { avatar_url: patch.avatarUrl } : {}),
        },
      }),
    removeAvatar: () => http.request<unknown>('/api/auth/avatar', { method: 'DELETE' }),

    notifications: async (limit = 50) =>
      mapNotificationFeed(await http.request(`/api/notifications?limit=${limit}`)),
    markNotificationRead: (id: number) =>
      http.request<unknown>(`/api/notifications/${id}/read`, { method: 'PATCH' }),
    markAllNotificationsRead: () =>
      http.request<unknown>('/api/notifications/read-all', { method: 'PATCH' }),
    respondToRequest: (id: number, action: 'accept' | 'decline') =>
      http.request<{ status: string }>(`/api/notifications/${id}/respond`, {
        method: 'POST',
        body: { action },
      }),

    settings: async (): Promise<UserSettings> =>
      mapSettings(await http.request('/api/user/settings')),
    updateSettings: async (patch: Partial<UserSettings>): Promise<UserSettings> =>
      mapSettings(
        await http.request('/api/user/settings', {
          method: 'PATCH',
          body: {
            ...(patch.notificationPreviews !== undefined && {
              notification_previews: patch.notificationPreviews,
            }),
            ...(patch.soundEnabled !== undefined && { sound_enabled: patch.soundEnabled }),
            ...(patch.postNotificationsEnabled !== undefined && {
              post_notifications_enabled: patch.postNotificationsEnabled,
            }),
          },
        }),
      ),
    /** Revokes every other session. The response carries a fresh token for this device. */
    logoutOthers: async (): Promise<AuthSession> =>
      mapSession(await post(http, '/api/user/sessions/logout-others')),

    registerPushToken: (input: {
      token: string;
      platform: 'ios' | 'android';
      deviceName?: string;
      appVersion?: string;
    }) =>
      http.request<unknown>('/api/push/tokens', {
        method: 'POST',
        body: {
          token: input.token,
          platform: input.platform,
          device_name: input.deviceName ?? null,
          app_version: input.appVersion ?? null,
        },
      }),
    unregisterPushToken: (token: string) =>
      http.request<unknown>('/api/push/tokens', { method: 'DELETE', body: { token } }),

    deleteAccount: (password: string) =>
      http.request<unknown>('/api/auth/me', { method: 'DELETE', body: { password } }),
  };
}

export type SocialApi = ReturnType<typeof createSocialApi>;
