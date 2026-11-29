import type { MerchantOrder, Order } from './ShopView'

interface InvoiceModalProps {
  order: MerchantOrder | Order | any
  shopName?: string
  onClose: () => void
}

export function InvoiceModal({ order, shopName = 'Gather Store', onClose }: InvoiceModalProps) {
  const orderCode = order.orderCode || order.order_code || `ORD-${order.id || '001'}`
  const orderDate = order.createdAt || order.created_at || order.date || new Date().toISOString()
  const shippingName = order.shippingName || order.shipping_name || order.shippingAddress?.fullName || 'Customer'
  const shippingPhone = order.shippingPhone || order.shipping_phone || order.shippingAddress?.phone || 'N/A'
  const shippingAddress = order.shippingAddress?.address || order.shipping_address || 'N/A'
  const shippingCity = order.shippingAddress?.city || order.shipping_city || 'Dhaka'
  const paymentMethod = (order.paymentMethod || order.payment_method || 'cod').toUpperCase()
  const status = order.status || 'Processing'
  const items = order.items || []
  const totalAmount = order.totalAmount ?? order.total_amount ?? order.total ?? 0

  function handlePrint() {
    window.print()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 text-slate-800 dark:text-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Top Action Bar */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 print:hidden">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Commercial Invoice</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-semibold text-xs hover:bg-blue-100 transition flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              Print / Save PDF
            </button>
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
        </div>

        {/* Invoice Printable Sheet */}
        <div className="flex-1 overflow-y-auto py-4 space-y-6 text-sm font-sans">
          {/* Invoice Header */}
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-blue-600 text-white font-extrabold flex items-center justify-center text-sm shadow-sm">
                  G
                </div>
                <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">
                  {shopName}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">Gather Multi-tenant Commerce Engine</p>
              <p className="text-xs text-slate-500">Official Merchant Tax Invoice</p>
            </div>
            <div className="text-right">
              <span className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400 block">
                {orderCode}
              </span>
              <span className="text-xs text-slate-500 block mt-0.5">
                Date: {new Date(orderDate).toLocaleDateString(undefined, { dateStyle: 'medium' })}
              </span>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400">
                Status: {status}
              </span>
            </div>
          </div>

          {/* Customer / Shipping Details Grid */}
          <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs">
            <div>
              <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Billed & Shipped To:</span>
              <p className="font-semibold text-slate-900 dark:text-white">{shippingName}</p>
              <p className="text-slate-500">{shippingPhone}</p>
              <p className="text-slate-500">{shippingAddress}, {shippingCity}</p>
            </div>
            <div>
              <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Payment & Logistics:</span>
              <p className="text-slate-600 dark:text-slate-400">Payment: <strong className="text-slate-900 dark:text-white">{paymentMethod}</strong></p>
              <p className="text-slate-600 dark:text-slate-400">Dispatch Hub: <span className="text-slate-800 dark:text-slate-200">Main Fulfillment Hub</span></p>
              <p className="text-slate-600 dark:text-slate-400">Courier: <span className="text-slate-800 dark:text-slate-200">Express Courier Delivery</span></p>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">Item Description</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item: any, idx: number) => {
                  const pName = item.productName || item.product_name || item.product?.name || `Product #${idx + 1}`
                  const qty = item.quantity || 1
                  const price = item.price || item.product?.price || 0
                  return (
                    <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-3 font-medium text-slate-900 dark:text-white">
                        {pName}
                        {item.description && (
                          <span className="block text-[11px] text-slate-400 font-normal truncate max-w-xs">{item.description}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-slate-600 dark:text-slate-300">
                        {qty}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-600 dark:text-slate-300">
                        ${price.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-white">
                        ${(price * qty).toFixed(2)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Summary Breakdown */}
          <div className="flex justify-end">
            <div className="w-64 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">${totalAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping & Handling:</span>
                <span className="text-emerald-600 font-semibold">FREE (Promotional)</span>
              </div>
              <div className="flex justify-between">
                <span>Estimated Tax (0%):</span>
                <span>$0.00</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white">
                <span>Total Amount:</span>
                <span className="text-blue-600 dark:text-blue-400">${totalAmount.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Barcode & Security stamp representation */}
          <div className="pt-4 border-t border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] text-slate-400">Order Verification Barcode:</span>
              <div className="h-6 flex items-center gap-0.5">
                {[2, 4, 1, 3, 5, 2, 6, 2, 1, 4, 3, 2, 5, 1, 3, 4, 2, 6, 1, 3, 4, 2, 5, 1].map((w, i) => (
                  <div key={i} className="bg-slate-800 dark:bg-slate-300 h-full" style={{ width: `${w * 1.5}px` }} />
                ))}
              </div>
              <span className="font-mono text-[9px] text-slate-400">{orderCode}</span>
            </div>
            <div className="text-right">
              <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1 justify-end">
                <svg className="w-3.5 h-3.5 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Verified Merchant Transaction
              </span>
              <span className="text-[10px] text-slate-400">Thank you for shopping on Gather!</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
