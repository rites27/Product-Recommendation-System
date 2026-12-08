import { Flame, Sparkles, Tag, Users } from 'lucide-react'
import { useMemo } from 'react'
import ProductCard from './ProductCard'

const SHELF_TABS = [
  { id: 'all', label: 'All' },
  { id: 'hybrid', label: 'Picked for You' },
  { id: 'popularity', label: 'Trending' },
  { id: 'collaborative', label: 'Shoppers Like You' },
  { id: 'content_based', label: 'Similar Products' },
]

function ShelfHeader({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  )
}

function EmptyShelf({ message }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 sm:text-sm">
      {message}
    </div>
  )
}

function RecommendationSections({
  activeShelf = 'all',
  onSelectShelf,
  recommendations,
  popularityOverride,
  similarProducts,
  similarAnchorName,
  selectedInterests,
  loading,
  userFeedbackMap,
  onInteract,
  onInspect,
  busyProductId,
}) {
  const pickedForYou = useMemo(() => {
    const raw = recommendations?.hybrid || []
    if (!selectedInterests || selectedInterests.length === 0) return raw.slice(0, 4)
    const set = new Set(selectedInterests)
    const matching = raw.filter((p) => set.has(p.category))
    const rest = raw.filter((p) => !set.has(p.category))
    return [...matching, ...rest].slice(0, 4)
  }, [recommendations, selectedInterests])

  const trendingProducts = useMemo(() => {
    if (popularityOverride?.length) return popularityOverride.slice(0, 4)
    return (recommendations?.popularity || []).slice(0, 4)
  }, [popularityOverride, recommendations])

  const shoppersLikeYou = useMemo(() => {
    return (recommendations?.collaborative || []).slice(0, 4)
  }, [recommendations])

  const similarItems = useMemo(() => {
    if (similarProducts?.length) return similarProducts.slice(0, 4)
    return (recommendations?.content_based || []).slice(0, 4)
  }, [similarProducts, recommendations])

  if (loading && !recommendations) {
    return (
      <section className="space-y-4">
        <div className="h-7 w-48 rounded bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-60 rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      </section>
    )
  }

  const show = (key) => activeShelf === 'all' || activeShelf === key

  return (
    <div className="space-y-8">
      <div
        role="tablist"
        aria-label="Recommendation sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {SHELF_TABS.map((tab) => {
          const isSelected = activeShelf === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectShelf(tab.id)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                isSelected
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {show('hybrid') && (
        <section className="space-y-4">
          <ShelfHeader
            icon={Sparkles}
            title="Picked for You"
            subtitle="Personalized recommendations combining your interests, similar shoppers, and ratings."
          />
          {pickedForYou.length === 0 ? (
            <EmptyShelf message="No personalized picks available right now. Try selecting interests or liking a product in the catalogue." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {pickedForYou.map((product) => (
                <ProductCard
                  key={`picked-${product.id}`}
                  product={product}
                  userFeedback={userFeedbackMap[product.id]}
                  onInteract={onInteract}
                  onInspect={onInspect}
                  busyProductId={busyProductId}
                  showReason
                />
              ))}
            </div>
          )}
        </section>
      )}

      {show('popularity') && (
        <section className="space-y-4">
          <ShelfHeader
            icon={Flame}
            title="Trending Products"
            subtitle={
              selectedInterests.length === 1
                ? `Most popular items in ${selectedInterests[0]}.`
                : 'Top-rated and most popular items across the store.'
            }
          />
          {trendingProducts.length === 0 ? (
            <EmptyShelf message="No trending products available for this selection yet. Try clearing your category filter." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {trendingProducts.map((product) => (
                <ProductCard
                  key={`trending-${product.id}`}
                  product={product}
                  userFeedback={userFeedbackMap[product.id]}
                  onInteract={onInteract}
                  onInspect={onInspect}
                  busyProductId={busyProductId}
                  showReason
                />
              ))}
            </div>
          )}
        </section>
      )}

      {show('collaborative') && (
        <section className="space-y-4">
          <ShelfHeader
            icon={Users}
            title="Shoppers Like You"
            subtitle="Products enjoyed by customers with similar tastes and interaction patterns."
          />
          {shoppersLikeYou.length === 0 ? (
            <EmptyShelf message="Like or rate a few products to discover what similar shoppers enjoy." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {shoppersLikeYou.map((product) => (
                <ProductCard
                  key={`collab-${product.id}`}
                  product={product}
                  userFeedback={userFeedbackMap[product.id]}
                  onInteract={onInteract}
                  onInspect={onInspect}
                  busyProductId={busyProductId}
                  showReason
                />
              ))}
            </div>
          )}
        </section>
      )}

      {show('content_based') && (
        <section className="space-y-4">
          <ShelfHeader
            icon={Tag}
            title="Similar Products"
            subtitle={
              similarAnchorName
                ? `Based on ${similarAnchorName} from your recent activity.`
                : 'Products matching your preferred categories and attributes.'
            }
          />
          {similarItems.length === 0 ? (
            <EmptyShelf message="No similar products found yet. Click or like any product to see attribute-matched items here." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {similarItems.map((product) => (
                <ProductCard
                  key={`similar-${product.id}`}
                  product={product}
                  userFeedback={userFeedbackMap[product.id]}
                  onInteract={onInteract}
                  onInspect={onInspect}
                  busyProductId={busyProductId}
                  showReason
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

export default RecommendationSections
