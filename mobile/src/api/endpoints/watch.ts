import { mapCommunity } from '../feedMappers';
import type { HttpClient } from '../http';
import type { BellLevel, ChannelPatch } from '../types/watch';
import {
  mapAnalytics,
  mapHistory,
  mapHistoryItem,
  mapIds,
  mapPlaylist,
  mapPlaylists,
  mapSubscription,
  mapSubscriptions,
} from '../watchMappers';

const slugPath = (slug: string) => encodeURIComponent(slug);

/** Everything under `/api/watch`. Videos themselves are ordinary posts (`source=watch`) read through the feed API. */
export function createWatchApi(http: HttpClient) {
  return {
    subscriptions: async () => mapSubscriptions(await http.request('/api/watch/subscriptions')),
    /** Toggle. The server also adds or removes the channel membership. */
    toggleSubscription: (slug: string) =>
      http.request<{ subscribed: boolean; slug: string; notification_level: string | null }>(
        `/api/watch/subscriptions/${slugPath(slug)}`,
        { method: 'POST' },
      ),
    setBell: async (slug: string, level: BellLevel) =>
      mapSubscription(
        await http.request(`/api/watch/subscriptions/${slugPath(slug)}`, {
          method: 'PATCH',
          body: { notification_level: level },
        }),
      ),

    history: async () => mapHistory(await http.request('/api/watch/history')),
    recordHistory: async (postId: number, progress: number, lastPositionSeconds: number) =>
      mapHistoryItem(
        await http.request(`/api/watch/history/${postId}`, {
          method: 'POST',
          body: { progress, last_position_seconds: lastPositionSeconds },
        }),
      ),
    clearHistory: () => http.request<unknown>('/api/watch/history', { method: 'DELETE' }),

    later: async () => mapIds(await http.request('/api/watch/later')),
    toggleLater: (postId: number) =>
      http.request<{ saved: boolean; post_id: number }>(`/api/watch/later/${postId}`, {
        method: 'POST',
      }),

    playlists: async () => mapPlaylists(await http.request('/api/watch/playlists')),
    createPlaylist: async (name: string) =>
      mapPlaylist(
        await http.request('/api/watch/playlists', { method: 'POST', body: { name } }),
      ),
    deletePlaylist: (id: number) =>
      http.request<unknown>(`/api/watch/playlists/${id}`, { method: 'DELETE' }),
    togglePlaylistItem: (playlistId: number, postId: number) =>
      http.request<{ in_playlist: boolean; playlist_id: number; post_id: number }>(
        `/api/watch/playlists/${playlistId}/items/${postId}`,
        { method: 'POST' },
      ),

    checkHandle: (slug: string) =>
      http.request<{ available: boolean; slug: string }>(
        `/api/watch/channels/check-handle?slug=${encodeURIComponent(slug)}`,
      ),
    updateChannel: async (slug: string, patch: ChannelPatch) =>
      mapCommunity(
        await http.request(`/api/watch/channels/${slugPath(slug)}`, {
          method: 'PATCH',
          body: {
            name: patch.name,
            description: patch.description,
            category: patch.category,
            privacy_type: patch.privacy,
          },
        }),
      ),
    analytics: async () => mapAnalytics(await http.request('/api/watch/analytics')),
  };
}

export type WatchApi = ReturnType<typeof createWatchApi>;
