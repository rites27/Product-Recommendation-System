import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

function InterestsFilter({ categories, selectedInterests, onToggleInterest, onClear }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const label =
    selectedInterests.length === 0
      ? 'Interests: All'
      : selectedInterests.length === 1
        ? `Interests: ${selectedInterests[0]}`
        : `Interests: ${selectedInterests.length} selected`

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition sm:text-sm ${
          selectedInterests.length > 0
            ? 'border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-50'
            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{label}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute left-0 z-20 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg sm:left-auto sm:right-0"
        >
          <div className="mb-1 flex items-center justify-between px-2.5 py-1.5">
            <span className="text-xs font-semibold text-slate-700">
              Preferred Interests
            </span>
            {selectedInterests.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Clear
              </button>
            )}
          </div>

          <div className="max-h-64 space-y-0.5 overflow-y-auto">
            {categories.map((cat) => {
              const active = selectedInterests.includes(cat)
              return (
                <button
                  key={cat}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => onToggleInterest(cat)}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium transition ${
                    active
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{cat}</span>
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default InterestsFilter
