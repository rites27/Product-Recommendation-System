import { useMemo, useState } from 'react'
import ProductCard from './ProductCard'

function ProductCatalog({
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onClearSearch,
  products,
  total,
  offset,
  limit,
  onPageChange,
  loading,
  userFeedbackMap,
  onInteract,
  onInspect,
  busyProductId,
}) {
  const [sortBy, setSortBy] = useState('featured')
  const currentPage = Math.floor(offset / limit) + 1
  const totalPages = Math.max(1, Math.ceil(total / limit))

  const sortedProducts = useMemo(() => {
    const list = [...products]
    if (sortBy === 'price-asc') return list.sort((a, b) => a.price - b.price)
    if (sortBy === 'price-desc') return list.sort((a, b) => b.price - a.price)
    if (sortBy === 'rating') return list.sort((a, b) => b.avg_rating - a.avg_rating)
    return list
  }, [products, sortBy])

  const hasFilter = selectedCategory !== 'All' || searchQuery.trim().length > 0

  return (
    <section className="space-y-4 border-t border-slate-200 pt-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            {searchQuery.trim()
              ? `Search Results for "${searchQuery.trim()}"`
              : selectedCategory !== 'All'
                ? `${selectedCategory} Products`
                : 'Product Catalogue'}
          </h2>
          <p className="text-xs text-slate-500">
            {total} {total === 1 ? 'item' : 'items'} found
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                onSelectCategory('All')
                onClearSearch()
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
            >
              Clear Filters
            </button>
          )}
          <select
            id="catalog-sort"
            name="catalog_sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort products"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-indigo-600 focus:outline-none"
          >
            <option value="featured">Sort: Top Rated</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Highest Rating</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-64 rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : sortedProducts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No products matched your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {sortedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              userFeedback={userFeedbackMap[product.id]}
              onInteract={onInteract}
              onInspect={onInspect}
              busyProductId={busyProductId}
            />
          ))}
        </div>
      )}

      {total > limit && (
        <div className="flex items-center justify-center gap-4 pt-2 text-xs text-slate-500">
          <button
            type="button"
            disabled={offset === 0}
            onClick={() => onPageChange(Math.max(0, offset - limit))}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-medium text-slate-700 transition hover:border-slate-300 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="tabular-nums">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={offset + limit >= total}
            onClick={() => onPageChange(offset + limit)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-medium text-slate-700 transition hover:border-slate-300 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </section>
  )
}

export default ProductCatalog
