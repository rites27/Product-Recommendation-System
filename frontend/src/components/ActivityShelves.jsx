function ActivityList({ title, emptyText, items, onInspect }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <span className="text-xs font-medium tabular-nums text-slate-400">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-500">{emptyText}</p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {items.map((item) => (
            <button
              key={`${title}-${item.id}`}
              type="button"
              onClick={() => onInspect(item.product_id)}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 text-left transition hover:border-indigo-200 hover:bg-indigo-50/40"
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-slate-900">
                  {item.product_name}
                </div>
                <div className="text-[11px] text-slate-500">{item.product_category}</div>
              </div>
              {item.rating && (
                <span className="shrink-0 text-xs font-medium text-amber-500">
                  ★ {item.rating}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function ActivityShelves({ recentInteractions, onInspect }) {
  const dedupeByProduct = (list, limit = 4) => {
    const seen = new Set()
    const result = []
    for (const item of list) {
      if (seen.has(item.product_id)) continue
      seen.add(item.product_id)
      result.push(item)
      if (result.length >= limit) break
    }
    return result
  }

  const recentlyViewed = dedupeByProduct(
    recentInteractions.filter((i) => i.interaction_type === 'view'),
    4,
  )
  const likedProducts = dedupeByProduct(
    recentInteractions.filter((i) => i.interaction_type === 'like'),
    4,
  )

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ActivityList
        title="Recently Viewed"
        emptyText="No recently viewed products yet. Click any product title to inspect it."
        items={recentlyViewed}
        onInspect={onInspect}
      />
      <ActivityList
        title="Liked Products"
        emptyText="No liked products yet. Click 👍 Like on any product to save it here."
        items={likedProducts}
        onInspect={onInspect}
      />
    </section>
  )
}

export default ActivityShelves
