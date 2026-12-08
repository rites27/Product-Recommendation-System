import { Menu, Plus, Search, ShoppingBag, Sparkles, X } from 'lucide-react'
import { useState } from 'react'

const NAV_ITEMS = [
  { id: 'shop', label: 'Shop' },
  { id: 'insights', label: 'Insights' },
]

function Header({
  activeView,
  onChangeView,
  onResetHome,
  categories,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  users,
  selectedUserId,
  onSelectUser,
  onOpenCreateUser,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleNav = (viewId) => {
    onChangeView(viewId)
    setMobileMenuOpen(false)
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      {/* Row 1: Brand, Nav, Category+Search, Demo User */}
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => {
              onResetHome()
              setMobileMenuOpen(false)
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <ShoppingBag className="h-4.5 w-4.5" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              SmartReco
            </span>
          </button>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Combined Category Dropdown + Search Bar */}
        <div className="hidden max-w-xl flex-1 md:flex">
          <div className="flex w-full items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-indigo-600 focus-within:bg-white">
            <select
              id="header-category-select"
              name="header_category"
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => {
                onSelectCategory(e.target.value)
                if (activeView !== 'shop') onChangeView('shop')
              }}
              className="max-w-[160px] truncate border-r border-slate-200 bg-slate-100/80 px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="header-search"
                name="header_search"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value)
                  if (activeView !== 'shop') onChangeView('shop')
                }}
                placeholder="Search products, brands, or tags..."
                className="w-full bg-transparent py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 sm:flex">
            <select
              id="demo-user-select"
              name="demo_user"
              aria-label="Select demo user"
              value={selectedUserId}
              onChange={(e) => onSelectUser(Number(e.target.value))}
              className="max-w-[180px] truncate rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition hover:border-slate-300 focus:border-indigo-600 focus:outline-none sm:text-sm"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  #{u.id} {u.display_name}
                  {u.interaction_count === 0 ? ' (New)' : ` (${u.interaction_count})`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenCreateUser}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Create User
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="space-y-3">
            <select
              id="mobile-category-select"
              name="mobile_category"
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => {
                onSelectCategory(e.target.value)
                if (activeView !== 'shop') onChangeView('shop')
                setMobileMenuOpen(false)
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700"
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="mobile-header-search"
                name="mobile_header_search"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value)
                  if (activeView !== 'shop') onChangeView('shop')
                }}
                placeholder="Search products..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex gap-1.5">
              {NAV_ITEMS.map((item) => {
                const active = activeView === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <label
                htmlFor="mobile-user-select"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-600"
              >
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                Active Shopper Profile
              </label>
              <select
                id="mobile-user-select"
                name="mobile_demo_user"
                value={selectedUserId}
                onChange={(e) => {
                  onSelectUser(Number(e.target.value))
                  setMobileMenuOpen(false)
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    #{u.id} {u.display_name}
                    {u.interaction_count === 0 ? ' (New)' : ` (${u.interaction_count})`}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  onOpenCreateUser()
                }}
                className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                Create Demo User
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}

export default Header
