import { ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { getProductVisual } from '../utils/categoryVisuals'

function ProductModal({ detail, userFeedback, onClose, onInteract, busyProductId }) {
  if (!detail) return null
  const { product, similar_products: similar } = detail
  const isLiked = Boolean(userFeedback?.liked)
  const isDisliked = Boolean(userFeedback?.disliked)
  const activeRating = userFeedback?.rating || 0
  const { icon: ProductIcon, bgClass, iconClass } = getProductVisual(product)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`relative flex h-32 items-center justify-center ${bgClass}`}>
          <ProductIcon className={`h-12 w-12 ${iconClass}`} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute right-4 top-4 inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-700 shadow-xs hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {product.category}
          </span>
          <h3 className="mt-1 text-xl font-bold text-slate-900">{product.name}</h3>

          <p className="mt-3 text-sm leading-relaxed text-slate-600">{product.description}</p>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            <span className="font-bold tabular-nums text-slate-900">
              ${Number(product.price).toFixed(2)}
            </span>
            <span className="tabular-nums text-amber-600">
              ★ {Number(product.avg_rating).toFixed(1)}{' '}
              <span className="text-slate-500">({product.rating_count} ratings)</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(product.tags || []).map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyProductId === product.id}
                onClick={() => onInteract(product.id, 'like')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  isLiked
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                {isLiked ? 'Liked' : 'Like'}
              </button>
              <button
                type="button"
                disabled={busyProductId === product.id}
                onClick={() => onInteract(product.id, 'dislike')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  isDisliked
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <ThumbsDown className="h-3.5 w-3.5" />
                {isDisliked ? 'Disliked' : 'Dislike'}
              </button>
            </div>

            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  disabled={busyProductId === product.id}
                  onClick={() => onInteract(product.id, 'rating', star)}
                  className={`min-h-[34px] px-0.5 text-base transition ${
                    star <= activeRating ? 'text-amber-400' : 'text-slate-300 hover:text-amber-300'
                  }`}
                  aria-label={`Rate ${star} stars`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <h4 className="text-sm font-semibold text-slate-900">Similar Products</h4>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {similar.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{item.name}</span>
                    <span className="shrink-0 font-medium tabular-nums text-slate-700">
                      ${Number(item.price).toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">{item.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ProductModal
