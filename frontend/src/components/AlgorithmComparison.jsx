const COMPARE_COLUMNS = [
  { key: 'hybrid', title: 'Hybrid (For You)', tag: 'Combined' },
  { key: 'content_based', title: 'Content-Based', tag: 'Item Similarity' },
  { key: 'collaborative', title: 'Collaborative', tag: 'Peer Overlap' },
  { key: 'popularity', title: 'Popularity', tag: 'Trending' },
]

function AlgorithmComparison({ recommendations, strategy, onInspect }) {
  if (!recommendations) return null

  return (
    <section className="space-y-4 border-t border-slate-200 pt-8">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            Algorithm Comparison
          </h2>
          <p className="text-xs text-slate-500">
            Side-by-side top picks from all four backend strategies for the active user.
          </p>
        </div>
        {strategy && (
          <span className="self-start rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 sm:self-auto">
            {strategy.collaborative_active
              ? 'Collaborative signal active'
              : 'Collaborative in fallback mode'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COMPARE_COLUMNS.map((col) => {
          const items = (recommendations[col.key] || []).slice(0, 3)
          return (
            <div
              key={col.key}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-semibold text-slate-900">{col.title}</h3>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {col.tag}
                </span>
              </div>

              <div className="space-y-2.5">
                {items.map((item, idx) => (
                  <button
                    key={`${col.key}-cmp-${item.id}`}
                    type="button"
                    onClick={() => onInspect(item.id)}
                    className="w-full rounded-lg border border-slate-200/80 bg-slate-50 p-2.5 text-left transition hover:border-indigo-200 hover:bg-indigo-50/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 line-clamp-1">
                        {idx + 1}. {item.name}
                      </span>
                      {typeof item.score === 'number' && item.score > 0 && (
                        <span className="shrink-0 text-[11px] font-medium tabular-nums text-indigo-600">
                          {item.score.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {item.category} • ${Number(item.price).toFixed(2)}
                    </div>
                    {item.reason && (
                      <p className="mt-1 text-[11px] leading-snug text-slate-600 line-clamp-2">
                        {item.reason}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default AlgorithmComparison
