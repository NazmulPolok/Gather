import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { ApiError, api } from './api/client'
import type { AuthResponse, AuthUser, NotificationItem, UserSearchResult } from './api/client'
import { AuthForm } from './auth/AuthForm'
import { NotificationCenter } from './notifications/NotificationCenter'
import { SettingsMenu } from './settings/SettingsMenu'
import { UserAvatar } from './components/UserAvatar'
import BackButton from './components/BackButton'
import { useUserSocket } from './realtime/useUserSocket'
import type { CartItem, UserShop } from './shop/ShopView'

// Each major view is loaded on demand so the first page load stays small.
const ChatHome = lazy(() => import('./chat/ChatHome').then(m => ({ default: m.ChatHome })))
const NewsFeed = lazy(() => import('./feed/NewsFeed').then(m => ({ default: m.NewsFeed })))
const ProfileView = lazy(() => import('./profile/ProfileView').then(m => ({ default: m.ProfileView })))
const SettingsView = lazy(() => import('./settings/SettingsView').then(m => ({ default: m.SettingsView })))
const ShopView = lazy(() => import('./shop/ShopView').then(m => ({ default: m.ShopView })))
const WatchView = lazy(() => import('./videos/WatchView').then(m => ({ default: m.WatchView })))

type View = 'chat' | 'feed' | 'watch' | 'shop' | 'profile' | 'settings'
const VIEW_PATHS: View[] = ['chat', 'feed', 'watch', 'shop', 'settings']

function parseLocation(): { view: View; username: string } {
  const parts = window.location.pathname.split('/').filter(Boolean)
  if (parts[0] === 'u' && parts[1]) {
    const name = decodeURIComponent(parts[1])
    return { view: 'profile', username: name === 'me' ? '' : name }
  }
  const match = VIEW_PATHS.find(v => v === parts[0])
  return { view: match ?? 'feed', username: '' }
}

// A page refresh always lands on the News Feed; opening a link directly (new tab, shared URL) still honours the path.
function initialRoute(): { view: View; username: string } {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  if (nav?.type !== 'reload') return parseLocation()
  if (window.location.pathname !== '/feed') window.history.replaceState(null, '', '/feed')
  return { view: 'feed', username: '' }
}

function pathForRoute(view: View, username: string): string {
  return view === 'profile' ? `/u/${encodeURIComponent(username || 'me')}` : `/${view}`
}

const TOKEN_KEY = 'gather_access_token'
const THEME_KEY = 'gather_theme'
const CART_KEY = 'gather_shop_cart'
type Theme = 'light' | 'dark'

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState<AuthUser | null>(null)
  const [checkingSession, setCheckingSession] = useState(Boolean(token))
  const [sessionError, setSessionError] = useState('')
  const [sessionAttempt, setSessionAttempt] = useState(0)
  // Server pushes a "notification" event over one account-wide socket; bumping this makes the bell refetch at once.
  const [notificationSignal, setNotificationSignal] = useState(0)
  const [notificationTarget, setNotificationTarget] = useState<NotificationItem | null>(null)
  const [unreadGroups, setUnreadGroups] = useState<Record<number, number>>({})
  const [theme, setTheme] = useState<Theme>(() => localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light')
  // The URL is the source of truth for the current view, so refresh, Back/Forward and shared links work.
  const [route, setRoute] = useState(initialRoute)
  const currentView = route.view
  const profileUsername = route.username
  const setCurrentView = useCallback((view: View) => setRoute(r => ({ ...r, view })), [])
  const setProfileUsername = useCallback((username: string) => setRoute(r => ({ ...r, username })), [])

  useEffect(() => {
    const path = pathForRoute(route.view, route.username)
    if (window.location.pathname !== path) window.history.pushState(null, '', path)
  }, [route])

  useEffect(() => {
    const onPopState = () => setRoute(parseLocation())
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])
  const [openPageModalTrigger, setOpenPageModalTrigger] = useState(false)
  const [openChannelTrigger, setOpenChannelTrigger] = useState(false)

  // Shop Cart State
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_KEY)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  function handleCartChange(newCart: CartItem[]) {
    setCart(newCart)
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(newCart))
    } catch {}
  }

  // User Shop state & trigger from Settings
  const [userShop, setUserShop] = useState<UserShop | null>(null)
  const [openShopModalTrigger, setOpenShopModalTrigger] = useState(false)
  const [pendingDirectChatPeer, setPendingDirectChatPeer] = useState<AuthUser | null>(null)

  const handleOpenChatWithPeer = useCallback((peer?: AuthUser) => {
    if (peer) {
      setPendingDirectChatPeer(peer)
    }
    setCurrentView('chat')
  }, [])

  // Header search state & effect
  const [headerSearchQuery, setHeaderSearchQuery] = useState('')
  const [headerSearchResults, setHeaderSearchResults] = useState<UserSearchResult[]>([])
  const [isHeaderSearching, setIsHeaderSearching] = useState(false)
  const [showHeaderDropdown, setShowHeaderDropdown] = useState(false)

  useEffect(() => {
    const q = headerSearchQuery.trim()
    if (!q || !token) {
      setHeaderSearchResults([])
      setIsHeaderSearching(false)
      return
    }

    setIsHeaderSearching(true)
    const timer = setTimeout(async () => {
      try {
        const results = await api.searchUsers(token, q, 6)
        setHeaderSearchResults(results)
      } catch {
        setHeaderSearchResults([])
      } finally {
        setIsHeaderSearching(false)
      }
    }, 250)

    return () => clearTimeout(timer)
  }, [headerSearchQuery, token])

  // Fetch authenticated user's shop from backend
  useEffect(() => {
    if (!token || !user) {
      setUserShop(null)
      return
    }
    let live = true
    api.getMyShop(token)
      .then(shop => {
        if (!live) return
        if (shop) {
          setUserShop({
            id: String(shop.id),
            ownerId: shop.owner_id,
            ownerUsername: shop.owner_username,
            name: shop.name,
            tagline: shop.tagline || '',
            category: shop.category as any,
            description: shop.description || '',
            email: shop.email || '',
            phone: shop.phone || '',
            address: shop.address || '',
            city: shop.city || '',
            logoUrl: shop.logo_url || undefined,
            bannerGradient: shop.banner_gradient || undefined,
            coverUrl: shop.cover_url || undefined,
            returnPolicy: shop.return_policy || '',
            rating: shop.rating,
            reviewsCount: shop.reviews_count,
            createdAt: shop.created_at,
            status: shop.status as any,
            productsCount: shop.products_count,
          })
        } else {
          setUserShop(null)
        }
      })
      .catch(() => {
        if (live) setUserShop(null)
      })
    return () => {
      live = false
    }
  }, [token, user?.id])

  function handleOpenShopFromSettings() {
    setCurrentView('shop')
    setOpenShopModalTrigger(true)
  }

  function handleOpenPageFromSettings() {
    setCurrentView('watch')
    setOpenPageModalTrigger(true)
  }

  function handleOpenChannelFromSettings() {
    setCurrentView('watch')
    setOpenChannelTrigger(true)
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    if (!token) {
      setUser(null)
      setSessionError('')
      setCheckingSession(false)
      return
    }
    let live = true
    setCheckingSession(true)
    setSessionError('')
    api.me(token).then(value => {
      if (live) setUser(value)
    }).catch((error: unknown) => {
      if (!live) return
      if (error instanceof ApiError && error.status === 401) {
        localStorage.removeItem(TOKEN_KEY)
        setToken(null)
      } else {
        setSessionError(error instanceof Error ? error.message : 'Could not restore your session')
      }
    }).finally(() => live && setCheckingSession(false))
    return () => { live = false }
  }, [token, sessionAttempt])

  function signedIn(result: AuthResponse) {
    localStorage.setItem(TOKEN_KEY, result.access_token)
    setUser(result.user)
    setSessionError('')
    setToken(result.access_token)
  }

  function signOut() {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem('gather_active_user_shop')
    setToken(null)
    setUser(null)
    setUserShop(null)
    setCart([])
    setNotificationTarget(null)
  }

  const realtimeConnected = useUserSocket(token && user ? token : null, event => {
    if (event.type === 'notification') setNotificationSignal(n => n + 1)
  })

  const handleNotificationSelect = useCallback((item: NotificationItem) => setNotificationTarget(item), [])
  const handleNotificationHandled = useCallback(() => setNotificationTarget(null), [])
  const handleUnreadGroups = useCallback((counts: Record<number, number>) => setUnreadGroups(counts), [])

  return (
    <div className="app-frame">
      <header className="site-header fb-site-header">
        {/* Left: Brand + Facebook Search Bar */}
        <div className="header-left">
          {token && user && currentView !== 'feed' && currentView !== 'settings' && (
            <BackButton
              className="header-back"
              label="News Feed"
              title="Back to News Feed"
              onClick={() => setCurrentView('feed')}
            />
          )}
          <a className="wordmark" href="/" aria-label="Gather home">
            <span className="brand-mark">g</span>gather
          </a>
          {token && user && (
            <div className="fb-header-search-wrap" style={{ position: 'relative' }}>
              <span className="fb-search-lens">
                <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
                  <path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z"/>
                </svg>
              </span>
              <input
                type="text"
                className="fb-header-search-input"
                aria-label="Search Gather"
                placeholder="Search Gather..."
                value={headerSearchQuery}
                onChange={e => {
                  setHeaderSearchQuery(e.target.value)
                  setShowHeaderDropdown(true)
                }}
                onFocus={() => {
                  if (headerSearchQuery.trim()) setShowHeaderDropdown(true)
                }}
              />
              {headerSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setHeaderSearchQuery('')
                    setHeaderSearchResults([])
                    setShowHeaderDropdown(false)
                  }}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748b',
                    fontSize: '13px',
                    lineHeight: 1,
                    padding: '4px',
                  }}
                  aria-label="Clear search"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                </button>
              )}

              {/* Floating Live Search Dropdown */}
              {showHeaderDropdown && headerSearchQuery.trim() && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    width: '320px',
                    maxHeight: '380px',
                    overflowY: 'auto',
                    background: 'var(--surface-bg, #ffffff)',
                    border: '1px solid var(--border-color, #e2e8f0)',
                    borderRadius: '12px',
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)',
                    zIndex: 1000,
                    padding: '6px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', borderBottom: '1px solid var(--border-color, #f1f5f9)', marginBottom: '4px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Search Results
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowHeaderDropdown(false)}
                      style={{ background: 'none', border: 'none', fontSize: '11px', color: '#94a3b8', cursor: 'pointer' }}
                    >
                      Close
                    </button>
                  </div>

                  {isHeaderSearching ? (
                    <div style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: '#64748b' }}>
                      <span className="spinner" style={{ width: '14px', height: '14px', display: 'inline-block', marginRight: '6px' }} /> Searching users…
                    </div>
                  ) : headerSearchResults.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {headerSearchResults.map(res => {
                        const name = res.nickname || `${res.first_name || ''} ${res.last_name || ''}`.trim() || res.username
                        const peerUser: AuthUser = {
                          id: res.id,
                          username: res.username,
                          email: '',
                          first_name: res.first_name || '',
                          last_name: res.last_name || '',
                          nickname: res.nickname,
                          avatar_url: res.avatar_url,
                        }
                        const isSelf = res.friend_status === 'self' || res.id === user.id

                        return (
                          <div
                            key={res.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '8px',
                              borderRadius: '8px',
                              background: 'transparent',
                              border: '1px solid transparent',
                              transition: 'background 0.15s',
                            }}
                            className="hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <div
                              onClick={() => {
                                setProfileUsername(res.username)
                                setCurrentView('profile')
                                setShowHeaderDropdown(false)
                              }}
                              style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, cursor: 'pointer', flex: 1 }}
                              title={`View ${name}'s profile`}
                            >
                              <UserAvatar avatarUrl={res.avatar_url} fallback={name} size={32} />
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-color, #0f172a)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {name} {isSelf && <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 400 }}>(You)</span>}
                                </div>
                                <div style={{ fontSize: '11px', color: '#64748b' }}>@{res.username}</div>
                              </div>
                            </div>
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => {
                                  handleOpenChatWithPeer(peerUser)
                                  setShowHeaderDropdown(false)
                                }}
                                style={{
                                  padding: '4px 10px',
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  color: '#ffffff',
                                  background: '#2563eb',
                                  border: 'none',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  flexShrink: 0,
                                  marginLeft: '6px',
                                }}
                              >
                                Chat
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: '#64748b' }}>
                      No accounts found matching "{headerSearchQuery}".
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center: Facebook-style navigation tabs (newsfeed -> chat -> shop) */}
        {token && user && (
          <nav className="fb-header-center-tabs" aria-label="Main navigation">
            {/* 1. News Feed */}
            <button
              type="button"
              className={`fb-tab-item ${currentView === 'feed' ? 'active' : ''}`}
              aria-current={currentView === 'feed' ? 'page' : undefined}
              onClick={() => setCurrentView('feed')}
              title="News Feed"
            >
              <span className="fb-tab-icon">
                <svg viewBox="0 0 28 28" width="22" height="22" fill="currentColor">
                  <path d="M14.004 3.515a1.5 1.5 0 0 1 1.01.397l9.5 8.5a1.5 1.5 0 0 1-.998 2.588h-.516v8.5a1.5 1.5 0 0 1-1.5 1.5h-4.5a1.5 1.5 0 0 1-1.5-1.5v-5.5h-3v5.5a1.5 1.5 0 0 1-1.5 1.5h-4.5a1.5 1.5 0 0 1-1.5-1.5v-8.5h-.516a1.5 1.5 0 0 1-.998-2.588l9.5-8.5a1.5 1.5 0 0 1 1.01-.397z"/>
                </svg>
              </span>
              <span className="fb-tab-label">News Feed</span>
            </button>

            {/* 2. Watch / Videos */}
            <button
              type="button"
              className={`fb-tab-item ${currentView === 'watch' ? 'active' : ''}`}
              aria-current={currentView === 'watch' ? 'page' : undefined}
              onClick={() => setCurrentView('watch')}
              title="Watch Videos & Pages"
            >
              <span className="fb-tab-icon">
                <svg viewBox="0 0 28 28" width="22" height="22" fill="currentColor">
                  <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h15A2.5 2.5 0 0 1 24 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 4 17.5v-11zM12 9.5v5l4.5-2.5L12 9.5zM8 22.5a1 1 0 0 1 1-1h10a1 1 0 1 1 0 2H9a1 1 0 0 1-1-1z"/>
                </svg>
              </span>
              <span className="fb-tab-label">Watch</span>
              <span className="fb-tab-new-tag" style={{ background: '#e02424' }}>VIDEOS</span>
            </button>

            {/* 3. Chat */}
            <button
              type="button"
              className={`fb-tab-item ${currentView === 'chat' ? 'active' : ''}`}
              aria-current={currentView === 'chat' ? 'page' : undefined}
              onClick={() => setCurrentView('chat')}
              title="Chat / Messenger"
            >
              <span className="fb-tab-icon">
                <svg viewBox="0 0 28 28" width="22" height="22" fill="currentColor">
                  <path d="M14 2.04c-6.72 0-12.18 5.14-12.18 11.5 0 3.62 1.77 6.85 4.56 8.94V26l3.41-1.88c1.33.37 2.74.58 4.21.58 6.72 0 12.18-5.14 12.18-11.5S20.72 2.04 14 2.04zm1.22 15.54l-3.11-3.32-6.07 3.32 6.67-7.08 3.19 3.32 5.99-3.32-6.67 7.08z"/>
                </svg>
              </span>
              <span className="fb-tab-label">Chat</span>
            </button>

            {/* 4. Shop */}
            <button
              type="button"
              className={`fb-tab-item ${currentView === 'shop' ? 'active' : ''}`}
              aria-current={currentView === 'shop' ? 'page' : undefined}
              onClick={() => setCurrentView('shop')}
              title="Gather Shop & Marketplace"
            >
              <span className="fb-tab-icon">
                <svg viewBox="0 0 28 28" width="22" height="22" fill="currentColor">
                  <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h17A1.5 1.5 0 0 1 24 8.5v2.88c0 1.45-.94 2.72-2.32 3.12-.48.14-.99.14-1.47 0A3.26 3.26 0 0 1 17.89 12a3.26 3.26 0 0 1-2.32 2.5 3.29 3.29 0 0 1-3.14 0A3.26 3.26 0 0 1 10.11 12a3.26 3.26 0 0 1-2.32 2.5c-.48.14-.99.14-1.47 0A3.24 3.24 0 0 1 4 11.38V8.5zM6 16.5a1.5 1.5 0 0 1 1.5-1.5h13a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 6 22.5v-6zm3 1.5v3h10v-3H9z"/>
                </svg>
              </span>
              <span className="fb-tab-label">Shop</span>
              <span className="fb-tab-new-tag">HOT</span>
            </button>
          </nav>
        )}

        {/* Right: Notification -> Setting -> Profile Icon */}
        <div className="header-right fb-header-right">
          {token && user && (
            <div className="fb-action-buttons-group">
              {/* 4. Notification */}
              <NotificationCenter
                token={token}
                refreshSignal={notificationSignal}
                realtimeConnected={realtimeConnected}
                onSelect={handleNotificationSelect}
                onUnreadGroups={handleUnreadGroups}
              />

              {/* 5. Create Channel (beside Settings) */}
              <button
                type="button"
                className="fb-create-channel-btn"
                onClick={handleOpenPageFromSettings}
                title="Create a Channel"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M23 7l-7 5 7 5V7z" />
                  <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                  <line x1="8.5" y1="9" x2="8.5" y2="15" />
                  <line x1="5.5" y1="12" x2="11.5" y2="12" />
                </svg>
                <span className="fb-create-channel-label">Create Channel</span>
              </button>

              {/* 6. Setting */}
              <SettingsMenu
                theme={theme}
                onThemeChange={setTheme}
                onSignOut={signOut}
                onOpenShop={handleOpenShopFromSettings}
                onOpenChannel={handleOpenChannelFromSettings}
                onCreateChannel={handleOpenPageFromSettings}
                onOpenSettingsHub={() => setCurrentView('settings')}
                hasUserShop={Boolean(userShop)}
              />
            </div>
          )}

          {/* 6. Profile Icon */}
          {user && (
            <div
              className="account-chip fb-account-chip"
              style={{ cursor: 'pointer' }}
              title="View your profile"
              role="button"
              tabIndex={0}
              aria-label="View your profile"
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setProfileUsername(user.username)
                  setCurrentView('profile')
                }
              }}
              onClick={() => {
                setProfileUsername(user.username)
                setCurrentView('profile')
              }}
            >
              <span className="avatar avatar-small">
                <UserAvatar
                  avatarUrl={user.avatar_url}
                  fallback={user.nickname || user.first_name || user.username}
                />
              </span>
              <span className="fb-account-name">
                {user.first_name || user.nickname || user.username}
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Main View Area */}
      <Suspense fallback={<div className="loading-screen"><span className="spinner" />Loading…</div>}>
      {checkingSession ? (
        <div className="loading-screen"><span className="spinner" />Restoring your session…</div>
      ) : token && sessionError ? (
        <div className="loading-screen">
          <div className="session-recovery">
            <strong>Can’t reach your account right now</strong>
            <p>{sessionError}</p>
            <button className="button button-primary" onClick={() => setSessionAttempt(value => value + 1)}>
              Try again
            </button>
            <button className="recovery-signout" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      ) : token && user ? (
        currentView === 'shop' ? (
          <ShopView
            token={token}
            user={user}
            cart={cart}
            onCartChange={handleCartChange}
            onOpenChat={() => setCurrentView('chat')}
            onOpenFeed={() => setCurrentView('feed')}
            userShop={userShop}
            onUserShopChange={setUserShop}
            openShopTrigger={openShopModalTrigger}
            onOpenShopTriggerHandled={() => setOpenShopModalTrigger(false)}
          />
        ) : currentView === 'watch' ? (
          <WatchView
            token={token}
            user={user}
            openPageTrigger={openPageModalTrigger}
            onOpenPageTriggerHandled={() => setOpenPageModalTrigger(false)}
            openChannelTrigger={openChannelTrigger}
            onOpenChannelTriggerHandled={() => setOpenChannelTrigger(false)}
            onOpenChat={() => setCurrentView('chat')}
            onOpenFeed={() => setCurrentView('feed')}
            onOpenProfile={(username) => {
              setProfileUsername(username)
              setCurrentView('profile')
            }}
          />
        ) : currentView === 'settings' ? (
          <SettingsView
            token={token}
            currentUser={user}
            theme={theme}
            onThemeChange={setTheme}
            onClose={() => setCurrentView('feed')}
            onOpenShop={handleOpenShopFromSettings}
            onOpenWatch={handleOpenPageFromSettings}
            onSignOut={signOut}
            onSessionRenewed={signedIn}
          />
        ) : currentView === 'feed' ? (
          <NewsFeed
            token={token}
            user={user}
            onOpenGroupChat={handleOpenChatWithPeer}
            onOpenProfile={(username) => {
              setProfileUsername(username)
              setCurrentView('profile')
            }}
            onOpenShop={() => setCurrentView('shop')}
            onOpenSettings={() => setCurrentView('settings')}
          />
        ) : currentView === 'profile' ? (
          <ProfileView
            token={token}
            currentUser={user}
            targetUsername={profileUsername || user.username}
            onUserUpdated={setUser}
            onBackToFeed={() => setCurrentView('feed')}
            onOpenChat={handleOpenChatWithPeer}
            onOpenProfile={(username) => {
              setProfileUsername(username)
              setCurrentView('profile')
            }}
          />
        ) : (
          <ChatHome
            token={token}
            user={user}
            notificationTarget={notificationTarget}
            onNotificationHandled={handleNotificationHandled}
            unreadGroups={unreadGroups}
            onUnreadGroups={handleUnreadGroups}
            pendingDirectChatPeer={pendingDirectChatPeer}
            onPendingDirectChatHandled={() => setPendingDirectChatPeer(null)}
          />
        )
      ) : (
        <AuthForm onSignedIn={signedIn} />
      )}
      </Suspense>
      {!user && (
        <footer className="site-footer">
          <span>Gather · good conversations, together.</span>
          <span>Made for your group</span>
        </footer>
      )}
    </div>
  )
}
