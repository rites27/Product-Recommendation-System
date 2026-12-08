import { ArrowUpRight, Flame, Sparkles, Tag } from 'lucide-react'
import { useMemo } from 'react'
import ProductCard from './ProductCard'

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
  recommendations,
  popularityOverride,
  similarProducts,
  similarAnchorName,
  selectedInterests,
  loading,
  hasHistory,
  userFeedbackMap,
  changeSummary,
  newPickIds,
  onDismissChangeSummary,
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
            <div key={n} className="h-64 rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-10">
      {!hasHistory && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 sm:text-sm">
          New shopper profile with no activity yet. Showing picks tailored to your selected
          interests and store-wide trends—like or rate any product to personalize further.
        </div>
      )}

      {changeSummary && (
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-950 sm:flex-row sm:items-center sm:text-sm">
          <div className="flex items-start gap-2 sm:items-center">
            <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 sm:mt-0" />
            <span>
              <strong>Before vs After:</strong> {changeSummary}
            </span>
          </div>
          {onDismissChangeSummary && (
            <button
              type="button"
              onClick={onDismissChangeSummary}
              className="self-start text-xs font-medium text-indigo-700 hover:text-indigo-900 sm:self-auto"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* 1. Picked for You (Primary Hybrid) */}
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
              <div key={`picked-${product.id}`} className="relative flex flex-col">
                {newPickIds?.has(product.id) && (
                  <span className="mb-1.5 inline-flex w-fit items-center rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    New Pick
                  </span>
                )}
                <div className="flex-1">
                  <ProductCard
                    product={product}
                    userFeedback={userFeedbackMap[product.id]}
                    onInteract={onInteract}
                    onInspect={onInspect}
                    busyProductId={busyProductId}
                    showReason
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Trending Products (Popularity) */}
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

      {/* 3. Similar Products (Dynamic Content-Based from selected/viewed/liked item) */}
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
    </div>
  )
}

export default RecommendationSections
