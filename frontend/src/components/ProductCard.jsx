import { Info, Star, ThumbsDown, ThumbsUp } from 'lucide-react'
import { useState } from 'react'
import { getProductVisual } from '../utils/categoryVisuals'

function ProductCard({
  product,
  userFeedback,
  onInteract,
  onInspect,
  busyProductId,
  showReason = false,
}) {
  const [hoverStar, setHoverStar] = useState(0)
  const [reasonOpen, setReasonOpen] = useState(false)
  const isBusy = busyProductId === product.id

  const isLiked = Boolean(userFeedback?.liked)
  const isDisliked = Boolean(userFeedback?.disliked)
  const activeRating = userFeedback?.rating || 0
  const { icon: ProductIcon, bgClass, iconClass } = getProductVisual(product)

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs transition hover:border-slate-300 hover:shadow-md">
      <button
        type="button"
        onClick={() => onInspect(product.id)}
        className={`relative flex h-28 w-full items-center justify-center ${bgClass} transition hover:opacity-95`}
        aria-label={`View details for ${product.name}`}
      >
        <ProductIcon className={`h-10 w-10 ${iconClass}`} />
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 shadow-2xs">
          {product.category}
        </span>
      </button>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onInspect(product.id)}
            className="min-h-[2.5rem] text-left text-sm font-semibold leading-snug text-slate-900 line-clamp-2 transition hover:text-indigo-600"
          >
            {product.name}
          </button>
          <span className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
            ${Number(product.price).toFixed(2)}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span className="font-medium text-slate-700">
              {Number(product.avg_rating).toFixed(1)}
            </span>
            <span className="text-slate-400">({product.rating_count})</span>
          </span>

          {showReason && product.reason && (
            <button
              type="button"
              onClick={() => setReasonOpen((prev) => !prev)}
              aria-expanded={reasonOpen}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              <Info className="h-3.5 w-3.5" />
              {reasonOpen ? 'Hide' : 'Why?'}
            </button>
          )}
        </div>

        {showReason && product.reason && reasonOpen && (
          <div className="mt-2.5 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
            {product.reason}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onInteract(product.id, 'like')}
              aria-pressed={isLiked}
              className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
                isLiked
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
              }`}
              title={isLiked ? 'Liked' : 'Like this product'}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
              {isLiked ? 'Liked' : 'Like'}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onInteract(product.id, 'dislike')}
              aria-pressed={isDisliked}
              className={`inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border px-2 py-1 text-xs font-medium transition disabled:opacity-50 ${
                isDisliked
                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
              }`}
              title={isDisliked ? 'Disliked' : 'Dislike this product'}
              aria-label="Dislike"
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>
          </div>

          <div
            className="flex items-center gap-0.5"
            onMouseLeave={() => setHoverStar(0)}
            title={activeRating ? `Your rating: ${activeRating}★` : 'Rate 1–5 stars'}
          >
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= (hoverStar || activeRating)
              return (
                <button
                  key={star}
                  type="button"
                  disabled={isBusy}
                  onMouseEnter={() => setHoverStar(star)}
                  onClick={() => onInteract(product.id, 'rating', star)}
                  className={`min-h-[30px] px-0.5 text-sm leading-none transition disabled:opacity-50 ${
                    active ? 'text-amber-400' : 'text-slate-300 hover:text-amber-300'
                  }`}
                  aria-label={`Rate ${star} stars`}
                >
                  ★
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </article>
  )
}

export default ProductCard
