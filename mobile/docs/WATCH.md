# Watch (Phase 8)

Status: implemented and verified by tests, type check, lint and an Android bundle export (2026-12-10). **Not yet seen on a device or emulator.**

## What is real (audit result)

Videos are ordinary posts with `source="watch"` and a `video_url`, in a channel (a community). Everything below was confirmed in `backend/app/routers/watch.py` and `routers/feed.py`.

| Capability | Backend | Mobile |
|---|---|---|
| Video feed | `GET /api/feed?source=watch&sort=new\|top` (offset pagination) | Watch tab, infinite scroll, sort chips |
| Search | None (web filters loaded items) | Filters the loaded videos only; the empty state says so |
| Video detail | `GET /api/feed/posts/{id}` | Player screen |
| Like | `POST /api/feed/posts/{id}/react` (toggle) | Like pill, optimistic |
| Dislike | **None** (web keeps it in local state) | Not built |
| Comments | Flat list, create, delete own | Same screen as the player. No threads |
| View count | `POST /api/feed/posts/{id}/view` | Once per app session per video |
| Resume | `POST /api/watch/history/{id}` (progress %, position) | Saved every 15 s, on pause, on background and on leaving |
| History | `GET/DELETE /api/watch/history` (latest 100) | Library, History |
| Watch Later | `GET /api/watch/later`, `POST /api/watch/later/{id}` (toggle) | Library, Watch later, card menu |
| Playlists | `GET/POST /api/watch/playlists`, `DELETE`, `POST .../items/{post}` (toggle) | Library, Playlists, "Save to playlist" sheet |
| Playlist reorder / rename | **None** | Not built (items stay in the order added) |
| Subscribe and bell | `POST/PATCH /api/watch/subscriptions/{slug}` | Subscribe button with All / Personalized / None |
| Channel create | `POST /api/feed/communities` (public, open, category) | Create channel |
| Handle check | `GET /api/watch/channels/check-handle` | Debounced live check |
| Channel avatar / cover | `POST /api/feed/communities/{slug}/avatar\|banner` | Cropped 1:1 and 16:9 pickers |
| Channel edit | `PATCH /api/watch/channels/{slug}` (name, description, category) | Customize channel |
| Channel delete | `DELETE /api/feed/communities/{slug}` | Danger Zone with typed `@handle` |
| Upload | `POST /api/feed/upload-media` then `POST /api/feed/posts` with `source=watch` | Upload screen |
| Analytics | `GET /api/watch/analytics` (totals and top 5 videos) | Studio overview, `react-native-svg` bars |
| Edit / delete video | `PATCH` (author only), `DELETE` (author or channel admin) | Edit video, player menu, Studio content |
| Super Thanks | `POST` returns 501 | Not built |
| Quality, captions, HLS, Live, Shorts, memberships | Simulated or absent | Not built |

### Behaviours worth knowing

- **Subscribing joins the channel.** The server toggles a membership together with the subscription, so a subscribed channel also appears in Spaces (communities).
- **The `@handle` is the community slug.** It is shown only to channel admins (`isAdmin`), as on the web. Viewers see the name. Subscriptions are shown by name for the same reason.
- **No thumbnails, durations or related-videos endpoint exist.** Cards show a play tile; "More from this channel" stands in for related videos.
- **Playlists and history return only ids.** Details are loaded one video at a time (first 60) and videos that are gone (404) are dropped.
- **Uploading a video with no channel auto-creates a private channel on the server.** Mobile always sends a channel id, so this never triggers.
- **Feed and Watch are separate.** The news feed sends `source=feed`; Watch sends `source=watch`.

## Upload limits (keep these visible)

The backend reads the whole upload into memory (`MAX_VIDEO_SIZE` 250 MB), then transcodes with ffmpeg **inside the request** (1080p H.264, 180 s timeout, falling back to a plain copy if ffmpeg fails or is missing).

- Mobile accepts MP4, MOV, WebM, MKV and AVI, rejects over 250 MB before uploading, and warns above 100 MB.
- The client timeout is 10 minutes. A large file on a slow connection can still fail; the screen offers Retry and Cancel.
- After the bytes are sent, the screen shows "Processing on the server" until the response arrives.
- Moving transcoding to a background worker is a backend change and is out of scope for Phase 8.

## Files

- API: `api/types/watch.ts`, `api/watchMappers.ts`, `api/endpoints/watch.ts` (plus `source` and `category` additions in the feed API).
- Logic (pure, tested): `features/watch/watchLogic.ts`, `lib/debounce.ts`.
- Data hooks: `features/watch/queries.ts`, `useWatchProgress.ts`, `useHandleAvailability.ts`.
- UI: `WatchPlayer`, `VideoCard`, `PlaylistSheet`, `SubscribeButton`, `BarChart`, `pickers`.
- Screens (`src/app/(app)/`): `(tabs)/watch`, `watch/[id]`, `watch/library`, `watch/playlist/[id]`, `watch/channel/[slug]`, `watch/create-channel`, `watch/channel-edit/[slug]`, `watch/studio`, `watch/upload`, `watch/edit-video/[id]`.

## Native change that needs a rebuild

`app.config.ts` now sets `['expo-video', { supportsPictureInPicture: true }]`. Picture-in-picture only works in a new development build (`npx expo run:android`); a JavaScript reload is not enough.

## Manual QA script (two accounts: A creates, B watches)

1. **A:** Watch tab, "Create channel". Type a name; the handle is suggested. Type a taken handle and see "That handle is taken". Pick a cropped picture and cover. Create. Expect the channel page with the picture, 0 subscribers, an Upload button.
2. **A:** Upload. Pick a short MP4. Expect a progress bar, then "Uploaded and processed". Set a title, Publish. Expect the player to open and the video to play.
3. **A:** Studio, Overview: 1 video, views counted. Content: the video is listed with Edit details and Delete video.
4. **B:** Watch tab: A's video is listed. Open it. Like, comment, Subscribe, change the bell, Save to Watch Later, Playlist, "Create and add". Change speed to 1.5x. Expect each to take effect immediately.
5. **B:** Play 30 s, press back, reopen the video. Expect it to resume near 30 s. Library, History shows it.
6. **B:** Enter picture-in-picture (needs the rebuilt app) and fullscreen from the native controls.
7. **B:** Library, Playlists, open the playlist, Play all with two videos: the next one starts after the first ends. Remove a video from the playlist.
8. **B:** Confirm the channel's `@handle` is not shown anywhere and there is no Studio entry.
9. **A:** Customize channel, change the description, save. Danger zone: type the wrong handle (button stays disabled), then the right one. Expect the channel and its videos to disappear for B.
10. Open a video, switch tab or lock the phone mid-play; expect the position to be saved (History updates).

## Known gaps

- Nothing was run on a device. Playback, PiP, fullscreen, the pickers' cropping UI, upload progress and keyboard behaviour are unverified.
- No thumbnails or durations (server has none).
- Search covers loaded videos only.
- Related videos are "more from this channel".
- Load of history, Watch Later and playlist details is one request per video (max 60).
- `API_CONTRACT.md` was not regenerated.
