import { useEffect, useState } from 'react'
import { api, type ApiProduct } from '../api/client'

interface StoreCatalogShareModalProps {
  token: string
  onSelectProduct: (product: ApiProduct) => void
  onClose: () => void
}

export function StoreCatalogShareModal({
  token,
  onSelectProduct,
  onClose,
}: StoreCatalogShareModalProps) {
  const [products, setProducts] = useState<ApiProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const list = await api.getProducts()
        setProducts(list)
      } catch (err) {
        console.warn('Failed to load products:', err)
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-slate-800 dark:text-slate-100 flex flex-col max-h-[85vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Share Product from Shop</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Business & social commerce sharing</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="my-3 relative">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search products in catalog..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Products list */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 py-1">
          {loading ? (
            <div className="text-center py-8 text-xs text-slate-400">Loading catalog...</div>
          ) : filtered.map(product => (
            <button
              key={product.id}
              type="button"
              onClick={() => {
                onSelectProduct(product)
                onClose()
              }}
              className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition text-left border border-slate-200/80 dark:border-slate-800"
            >
              <div className="h-12 w-12 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                {product.image_url ? (
                  <img src={product.image_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <svg className="w-6 h-6 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <path d="M16 10a4 4 0 0 1-8 0" />
                  </svg>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {product.name}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                  ${product.price.toFixed(2)}
                  {product.original_price && (
                    <span className="ml-1.5 text-slate-400 line-through font-normal">
                      ${product.original_price.toFixed(2)}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-xl">
                Share
              </div>
            </button>
          ))}
          {!loading && filtered.length === 0 && (
            <div className="text-center py-6 text-xs text-slate-400">No products found.</div>
          )}
        </div>
      </div>
    </div>
  )
}
