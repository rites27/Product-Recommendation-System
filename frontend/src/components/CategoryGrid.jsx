import { LayoutGrid } from 'lucide-react'
import { getCategoryVisual } from '../utils/categoryVisuals'

function CategoryGrid({ categories, selectedCategory, onSelectCategory }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            Shop by Category
          </h2>
          <p className="text-xs text-slate-500">
            Select a category to filter the product catalogue below.
          </p>
        </div>

        {selectedCategory !== 'All' && (
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            All Categories
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {categories.map((cat) => {
          const { icon: Icon, bgClass, iconClass } = getCategoryVisual(cat)
          const active = selectedCategory === cat
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCategory(active ? 'All' : cat)}
              className={`group flex flex-col items-center justify-center gap-2.5 rounded-xl border p-3.5 text-center transition ${
                active
                  ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600/30 shadow-xs'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
              }`}
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                  active ? 'bg-indigo-600 text-white' : `${bgClass} ${iconClass}`
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span
                className={`text-xs font-medium leading-tight ${
                  active ? 'text-indigo-900' : 'text-slate-700 group-hover:text-slate-900'
                }`}
              >
                {cat}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export default CategoryGrid
