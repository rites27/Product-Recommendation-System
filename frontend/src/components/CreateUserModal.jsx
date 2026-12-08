import { useState } from 'react'

function CreateUserModal({ isOpen, categories, onClose, onCreate }) {
  const [displayName, setDisplayName] = useState('')
  const [selectedCats, setSelectedCats] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  if (!isOpen) return null

  const toggleCat = (cat) => {
    setSelectedCats((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (displayName.trim().length < 2) {
      setError('Please enter a name (at least 2 characters).')
      return
    }
    if (selectedCats.length === 0) {
      setError('Please select at least one preferred category.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      await onCreate({
        displayName: displayName.trim(),
        preferredCategories: selectedCats,
      })
      setDisplayName('')
      setSelectedCats([])
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to create demo user.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">Create User</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          Start with a fresh cold-start profile and test how recommendations adapt to your choices.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="new-user-name"
              className="block text-xs font-medium text-slate-700"
            >
              Display Name
            </label>
            <input
              id="new-user-name"
              name="display_name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g., John Doe"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700">
              Preferred Categories ({selectedCats.length} selected)
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {categories.map((cat) => {
                const active = selectedCats.includes(cat)
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleCat(cat)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${active
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                      }`}
                  >
                    {active ? `✓ ${cat}` : cat}
                  </button>
                )
              })}
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create & Switch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default CreateUserModal
