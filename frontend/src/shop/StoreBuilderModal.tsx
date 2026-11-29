import { useState } from 'react'

export interface StoreThemeConfig {
  themeId: 'dawn' | 'obsidian' | 'cyber' | 'emerald'
  subdomain: string
  announcementBar: {
    enabled: boolean
    text: string
  }
  heroBanner: {
    heading: string
    subheading: string
    ctaText: string
    bgUrl: string
  }
  sections: {
    featuredCollection: boolean
    brandStory: boolean
    testimonials: boolean
    newsletter: boolean
  }
}

interface StoreBuilderModalProps {
  shopName: string
  shopSlug: string
  currentConfig?: StoreThemeConfig
  onSaveConfig: (config: StoreThemeConfig) => void
  onClose: () => void
}

export function StoreBuilderModal({
  shopName,
  shopSlug,
  currentConfig,
  onSaveConfig,
  onClose,
}: StoreBuilderModalProps) {
  const [themeId, setThemeId] = useState<StoreThemeConfig['themeId']>(
    currentConfig?.themeId || 'dawn'
  )
  const [subdomain, setSubdomain] = useState(currentConfig?.subdomain || shopSlug)
  const [announcementText, setAnnouncementText] = useState(
    currentConfig?.announcementBar?.text || 'Free express delivery on orders over $50 | Use code FREESHIP'
  )
  const [announcementEnabled, setAnnouncementEnabled] = useState(
    currentConfig?.announcementBar?.enabled ?? true
  )
  const [heroHeading, setHeroHeading] = useState(
    currentConfig?.heroBanner?.heading || `Welcome to ${shopName}`
  )
  const [heroSubheading, setHeroSubheading] = useState(
    currentConfig?.heroBanner?.subheading || 'Curated premium tech, gadgets, and lifestyle essentials.'
  )
  const [heroCta, setHeroCta] = useState(currentConfig?.heroBanner?.ctaText || 'Shop Collection')
  const [sections, setSections] = useState({
    featuredCollection: currentConfig?.sections?.featuredCollection ?? true,
    brandStory: currentConfig?.sections?.brandStory ?? true,
    testimonials: currentConfig?.sections?.testimonials ?? true,
    newsletter: currentConfig?.sections?.newsletter ?? true,
  })

  const [activeTab, setActiveTab] = useState<'theme' | 'sections' | 'domain'>('theme')

  const themes = [
    {
      id: 'dawn',
      name: 'Dawn Minimalist',
      desc: 'Clean, light typography with spacious product grids and high conversion checkout.',
      previewClass: 'bg-white border-slate-200 text-slate-900',
      accent: '#2563eb',
    },
    {
      id: 'obsidian',
      name: 'Midnight Obsidian',
      desc: 'Sleek dark mode theme with metallic accents and dramatic product spotlighting.',
      previewClass: 'bg-slate-950 border-slate-800 text-white',
      accent: '#3b82f6',
    },
    {
      id: 'cyber',
      name: 'Cyberpunk Neon',
      desc: 'High energy esports and gaming aesthetic with glowing gradients and badges.',
      previewClass: 'bg-purple-950 border-purple-800 text-purple-100',
      accent: '#a855f7',
    },
    {
      id: 'emerald',
      name: 'Emerald Prestige',
      desc: 'Sophisticated luxury design tailored for premium brands and artisanal products.',
      previewClass: 'bg-emerald-950 border-emerald-800 text-emerald-100',
      accent: '#10b981',
    },
  ]

  function handleSave() {
    onSaveConfig({
      themeId,
      subdomain,
      announcementBar: {
        enabled: announcementEnabled,
        text: announcementText,
      },
      heroBanner: {
        heading: heroHeading,
        subheading: heroSubheading,
        ctaText: heroCta,
        bgUrl: '',
      },
      sections,
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 text-slate-800 dark:text-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Store Builder & Theme Engine</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Shopify-style visual sections & layout customization</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Close"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Builder Subtabs */}
        <div className="my-3 flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('theme')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'theme' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Store Themes
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sections')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'sections' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Page Sections
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('domain')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'domain' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Custom Domain
          </button>
        </div>

        {/* Tab 1: Themes */}
        {activeTab === 'theme' && (
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose an aesthetic theme for your online storefront. Each theme provides curated palettes and typography.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {themes.map(t => {
                const isSelected = themeId === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id as any)}
                    className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between ${
                      isSelected
                        ? 'border-blue-600 ring-2 ring-blue-600/30 bg-blue-50/40 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-white">{t.name}</span>
                        {isSelected && (
                          <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/60 px-2 py-0.5 rounded-full">
                            Active Theme
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mb-3">
                        {t.desc}
                      </p>
                    </div>
                    {/* Theme color swatch preview */}
                    <div className="h-6 rounded-lg w-full flex overflow-hidden border border-slate-200/60 dark:border-slate-700">
                      <div className="w-1/3" style={{ background: t.accent }} />
                      <div className="w-1/3 bg-slate-200 dark:bg-slate-800" />
                      <div className="w-1/3 bg-slate-100 dark:bg-slate-900" />
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Sections */}
        {activeTab === 'sections' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 py-1 text-xs">
            {/* Announcement bar */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200">Announcement Bar</span>
                <input
                  type="checkbox"
                  checked={announcementEnabled}
                  onChange={e => setAnnouncementEnabled(e.target.checked)}
                  className="rounded text-blue-600"
                />
              </div>
              {announcementEnabled && (
                <input
                  type="text"
                  value={announcementText}
                  onChange={e => setAnnouncementText(e.target.value)}
                  placeholder="Banner message..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              )}
            </div>

            {/* Hero banner config */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">Hero Showcase Banner</span>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Headline</label>
                <input
                  type="text"
                  value={heroHeading}
                  onChange={e => setHeroHeading(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Subheadline</label>
                <input
                  type="text"
                  value={heroSubheading}
                  onChange={e => setHeroSubheading(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Button Call to Action</label>
                <input
                  type="text"
                  value={heroCta}
                  onChange={e => setHeroCta(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Content Section Toggles */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
              <span className="font-bold text-slate-800 dark:text-slate-200 block mb-1">Page Section Modules</span>
              <label className="flex items-center justify-between py-1">
                <span className="text-slate-700 dark:text-slate-300">Featured Collections Grid</span>
                <input
                  type="checkbox"
                  checked={sections.featuredCollection}
                  onChange={e => setSections({ ...sections, featuredCollection: e.target.checked })}
                  className="rounded text-blue-600"
                />
              </label>
              <label className="flex items-center justify-between py-1 border-t border-slate-200/60 dark:border-slate-700">
                <span className="text-slate-700 dark:text-slate-300">Merchant Brand Story & Mission</span>
                <input
                  type="checkbox"
                  checked={sections.brandStory}
                  onChange={e => setSections({ ...sections, brandStory: e.target.checked })}
                  className="rounded text-blue-600"
                />
              </label>
              <label className="flex items-center justify-between py-1 border-t border-slate-200/60 dark:border-slate-700">
                <span className="text-slate-700 dark:text-slate-300">Customer Testimonials & Verified Reviews</span>
                <input
                  type="checkbox"
                  checked={sections.testimonials}
                  onChange={e => setSections({ ...sections, testimonials: e.target.checked })}
                  className="rounded text-blue-600"
                />
              </label>
              <label className="flex items-center justify-between py-1 border-t border-slate-200/60 dark:border-slate-700">
                <span className="text-slate-700 dark:text-slate-300">Newsletter & Promo Subscription Bar</span>
                <input
                  type="checkbox"
                  checked={sections.newsletter}
                  onChange={e => setSections({ ...sections, newsletter: e.target.checked })}
                  className="rounded text-blue-600"
                />
              </label>
            </div>
          </div>
        )}

        {/* Tab 3: Custom Domain */}
        {activeTab === 'domain' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 py-1 text-xs">
            <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
              <span className="font-bold text-blue-900 dark:text-blue-200 block mb-1">Your Gather Managed Subdomain</span>
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  value={subdomain}
                  onChange={e => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  className="w-48 rounded-xl border border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white"
                />
                <span className="font-mono text-slate-500 font-bold">.gather.shop</span>
                <span className="ml-auto text-emerald-600 font-bold flex items-center gap-1 text-[11px]">
                  <svg className="w-3.5 h-3.5 text-emerald-600 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  SSL Active
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">Connect External Custom Domain</span>
              <p className="text-slate-500 leading-relaxed text-[11px]">
                To connect a domain like <code>store.yourbrand.com</code>, add a CNAME record pointing to <code>cname.gather.shop</code> in your DNS provider (Cloudflare, GoDaddy, Namecheap).
              </p>
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[11px] flex justify-between items-center">
                <span>CNAME: cname.gather.shop</span>
                <span className="text-slate-400">TTL: Auto</span>
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition shadow-xs"
          >
            Publish Store Changes
          </button>
        </div>
      </div>
    </div>
  )
}
