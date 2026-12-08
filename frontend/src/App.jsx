import { ArrowRight, RefreshCw, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  createDemoUser,
  fetchCategories,
  fetchContentRecommendations,
  fetchHealth,
  fetchPopularityRecommendations,
  fetchProductDetail,
  fetchProducts,
  fetchRecommendations,
  fetchUserInteractions,
  fetchUsers,
  postInteraction,
} from './api/client'
import CategoryGrid from './components/CategoryGrid'
import CreateUserModal from './components/CreateUserModal'
import DemoInsights from './components/DemoInsights'
import Header from './components/Header'
import HowItWorks from './components/HowItWorks'
import ProductCatalog from './components/ProductCatalog'
import ProductModal from './components/ProductModal'
import RecommendationSections from './components/RecommendationSections'

const PAGE_SIZE = 12

function buildFeedbackMap(interactions) {
  const map = {}
  for (const item of interactions) {
    const pid = item.product_id
    if (!map[pid]) {
      map[pid] = { liked: false, disliked: false, rating: 0, decided: false }
    }
    if (!map[pid].decided && item.interaction_type === 'like') {
      map[pid].liked = true
      map[pid].decided = true
    } else if (!map[pid].decided && item.interaction_type === 'dislike') {
      map[pid].disliked = true
      map[pid].decided = true
    }
    if (!map[pid].rating && item.rating) {
      map[pid].rating = Math.round(Number(item.rating))
    }
  }
  return map
}

function computePickedList(rawHybrid, interests) {
  const list = rawHybrid || []
  if (!interests || interests.length === 0) return list.slice(0, 4)
  const set = new Set(interests)
  const matching = list.filter((p) => set.has(p.category))
  const rest = list.filter((p) => !set.has(p.category))
  return [...matching, ...rest].slice(0, 4)
}

function getAnchorInteraction(interactions, inspectedId) {
  if (inspectedId) {
    const match = interactions.find((i) => i.product_id === inspectedId)
    if (match) return match
  }
  return (
    interactions.find((i) => i.interaction_type === 'like') ||
    interactions.find((i) => i.interaction_type === 'view') ||
    interactions.find((i) => i.interaction_type === 'rating' && Number(i.rating) >= 4) ||
    null
  )
}

function App() {
  const [activeView, setActiveView] = useState('shop')
  const [users, setUsers] = useState([])
  const [selectedUserId, setSelectedUserId] = useState(1)
  const [categories, setCategories] = useState([])
  const [selectedInterests, setSelectedInterests] = useState([])

  const [recommendations, setRecommendations] = useState(null)
  const [strategy, setStrategy] = useState(null)
  const [popularityOverride, setPopularityOverride] = useState(null)
  const [similarProducts, setSimilarProducts] = useState(null)
  const [similarAnchorName, setSimilarAnchorName] = useState(null)
  const [lastInspectedId, setLastInspectedId] = useState(null)
  const [hasHistory, setHasHistory] = useState(true)
  const [recoLoading, setRecoLoading] = useState(true)

  const [products, setProducts] = useState([])
  const [totalProducts, setTotalProducts] = useState(0)
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [offset, setOffset] = useState(0)
  const [catalogLoading, setCatalogLoading] = useState(true)

  const [recentInteractions, setRecentInteractions] = useState([])
  const [productDetail, setProductDetail] = useState(null)
  const [createUserOpen, setCreateUserOpen] = useState(false)
  const [busyProductId, setBusyProductId] = useState(null)
  const [retrying, setRetrying] = useState(false)
  const [showDemoGuide, setShowDemoGuide] = useState(() => {
    try {
      return window.sessionStorage.getItem('smartreco_demo_guide_dismissed') !== '1'
    } catch {
      return true
    }
  })
  const [changeSummary, setChangeSummary] = useState(null)
  const [newPickIds, setNewPickIds] = useState(() => new Set())
  const [toast, setToast] = useState(null)
  const [errorMsg, setErrorMsg] = useState(null)

  const catalogRef = useRef(null)

  const showToast = useCallback((message) => {
    setToast(message)
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev))
    }, 3000)
  }, [])

  useEffect(() => {
    let active = true
    async function init() {
      try {
        await fetchHealth()
        if (!active) return
        const [usersRes, catsRes] = await Promise.all([fetchUsers(500), fetchCategories()])
        if (!active) return
        const loadedUsers = usersRes.users || []
        setUsers(loadedUsers)
        setCategories(catsRes.categories || [])
        const firstUser = loadedUsers.find((u) => u.id === 1) || loadedUsers[0]
        if (firstUser) {
          setSelectedInterests(firstUser.preferred_categories || [])
        }
        setErrorMsg(null)
      } catch (err) {
        if (!active) return
        setErrorMsg(err.message || 'Unable to reach SmartReco API')
      }
    }
    init()
    return () => {
      active = false
    }
  }, [])

  const loadUserContext = useCallback(async (uid) => {
    setRecoLoading(true)
    try {
      const [recoRes, histRes, usersRes] = await Promise.all([
        fetchRecommendations(uid, 12),
        fetchUserInteractions(uid, 50),
        fetchUsers(500),
      ])
      setRecommendations(recoRes.algorithms)
      setStrategy(recoRes.strategy || null)
      setHasHistory(Boolean(recoRes.has_history))
      setRecentInteractions(histRes.interactions || [])
      if (usersRes?.users) setUsers(usersRes.users)
      setErrorMsg(null)
      return recoRes
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load recommendations')
      return null
    } finally {
      setRecoLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    async function fetchUserData() {
      try {
        const [recoRes, histRes] = await Promise.all([
          fetchRecommendations(selectedUserId, 12),
          fetchUserInteractions(selectedUserId, 50),
        ])
        if (!active) return
        setRecommendations(recoRes.algorithms)
        setStrategy(recoRes.strategy || null)
        setHasHistory(Boolean(recoRes.has_history))
        setRecentInteractions(histRes.interactions || [])
        setErrorMsg(null)
      } catch (err) {
        if (!active) return
        setErrorMsg(err.message || 'Failed to load recommendations')
      } finally {
        if (active) setRecoLoading(false)
      }
    }
    fetchUserData()
    return () => {
      active = false
    }
  }, [selectedUserId])

  // Dynamically fetch Similar Products anchored to selected, recently viewed, or liked product
  useEffect(() => {
    let active = true
    async function loadSimilar() {
      const anchor = getAnchorInteraction(recentInteractions, lastInspectedId)
      if (!anchor) {
        setSimilarProducts(null)
        setSimilarAnchorName(null)
        return
      }
      try {
        const res = await fetchContentRecommendations(selectedUserId, 4, anchor.product_id)
        if (!active) return
        setSimilarProducts(res.items || null)
        setSimilarAnchorName(anchor.product_name)
      } catch {
        if (active) {
          setSimilarProducts(null)
          setSimilarAnchorName(null)
        }
      }
    }
    loadSimilar()
    return () => {
      active = false
    }
  }, [selectedUserId, recentInteractions, lastInspectedId])

  // Sync Trending Products with single selected interest via backend ?category= API
  useEffect(() => {
    let active = true
    async function syncInterestPopularity() {
      if (selectedInterests.length !== 1) {
        setPopularityOverride(null)
        return
      }
      try {
        const res = await fetchPopularityRecommendations(
          selectedUserId,
          4,
          selectedInterests[0],
        )
        if (!active) return
        setPopularityOverride(res.items || null)
      } catch {
        if (active) setPopularityOverride(null)
      }
    }
    syncInterestPopularity()
    return () => {
      active = false
    }
  }, [selectedUserId, selectedInterests])

  useEffect(() => {
    let active = true
    async function loadCatalog() {
      setCatalogLoading(true)
      try {
        const res = await fetchProducts({
          category: selectedCategory,
          search: searchQuery,
          limit: PAGE_SIZE,
          offset,
        })
        if (!active) return
        setProducts(res.products || [])
        setTotalProducts(res.total || 0)
      } catch (err) {
        if (!active) return
        setErrorMsg(err.message || 'Failed to load products')
      } finally {
        if (active) setCatalogLoading(false)
      }
    }
    loadCatalog()
    return () => {
      active = false
    }
  }, [selectedCategory, searchQuery, offset])

  const userFeedbackMap = useMemo(
    () => buildFeedbackMap(recentInteractions),
    [recentInteractions],
  )

  const handleSelectUser = (uid) => {
    setRecoLoading(true)
    setLastInspectedId(null)
    setChangeSummary(null)
    setNewPickIds(new Set())
    setSelectedUserId(uid)
    const nextUser = users.find((u) => u.id === uid)
    setSelectedInterests(nextUser?.preferred_categories || [])
  }

  const handleCreateUser = async ({ displayName, preferredCategories }) => {
    const res = await createDemoUser({ displayName, preferredCategories })
    const newUser = res.user
    setUsers((prev) => [...prev, newUser])
    setRecoLoading(true)
    setLastInspectedId(null)
    setChangeSummary(null)
    setNewPickIds(new Set())
    setSelectedUserId(newUser.id)
    setSelectedInterests(newUser.preferred_categories || [])
    showToast(`Created #${newUser.id} ${newUser.display_name}`)
  }

  const handleDismissGuide = () => {
    setShowDemoGuide(false)
    try {
      window.sessionStorage.setItem('smartreco_demo_guide_dismissed', '1')
    } catch {
      // ignore storage errors
    }
  }

  const handleRetryConnection = async () => {
    setRetrying(true)
    try {
      await fetchHealth()
      const [usersRes, catsRes, prodRes] = await Promise.all([
        fetchUsers(500),
        fetchCategories(),
        fetchProducts({
          category: selectedCategory,
          search: searchQuery,
          limit: PAGE_SIZE,
          offset,
        }),
      ])
      const loadedUsers = usersRes.users || []
      setUsers(loadedUsers)
      setCategories(catsRes.categories || [])
      setProducts(prodRes.products || [])
      setTotalProducts(prodRes.total || 0)
      await loadUserContext(selectedUserId)
      setErrorMsg(null)
    } catch (err) {
      setErrorMsg(err.message || 'Unable to reach SmartReco API')
    } finally {
      setRetrying(false)
    }
  }

  const handleToggleInterest = (cat) => {
    setSelectedInterests((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    )
  }

  const handleCategoryChange = (cat, shouldScroll = false) => {
    setSelectedCategory(cat)
    setOffset(0)
    if (shouldScroll && cat !== 'All') {
      window.setTimeout(() => {
        catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    }
  }

  const handleSearchChange = (q) => {
    setSearchQuery(q)
    setOffset(0)
  }

  const handleInteract = async (productId, interactionType, rating = null) => {
    const beforeItems = computePickedList(recommendations?.hybrid, selectedInterests)
    const beforeIds = beforeItems.map((p) => p.id)
    const beforeSet = new Set(beforeIds)

    setBusyProductId(productId)
    try {
      await postInteraction({
        userId: selectedUserId,
        productId,
        interactionType,
        rating,
      })
      const label =
        interactionType === 'rating'
          ? `Rated ${rating}★`
          : interactionType === 'like'
            ? 'Liked product'
            : 'Disliked product'
      showToast(`${label} — recommendations updated`)
      const refreshed = await loadUserContext(selectedUserId)
      if (refreshed?.algorithms?.hybrid) {
        const afterItems = computePickedList(refreshed.algorithms.hybrid, selectedInterests)
        const afterIds = afterItems.map((p) => p.id)
        const added = afterItems.filter((p) => !beforeSet.has(p.id))
        setNewPickIds(new Set(added.map((p) => p.id)))

        if (added.length > 0) {
          const names = added
            .slice(0, 2)
            .map((p) => p.name)
            .join(', ')
          setChangeSummary(
            `${added.length} new ${added.length === 1 ? 'pick' : 'picks'} entered Picked for You (${names}${added.length > 2 ? ', …' : ''}).`,
          )
        } else if (beforeIds.join(',') !== afterIds.join(',')) {
          setChangeSummary('Picked for You order updated based on your latest interaction.')
        } else {
          setChangeSummary('Recommendations refreshed — your top 4 picks remained the strongest match.')
        }
      }
    } catch (err) {
      showToast(`Error: ${err.message}`)
    } finally {
      setBusyProductId(null)
    }
  }

  const handleInspect = async (productId) => {
    try {
      setLastInspectedId(productId)
      const detail = await fetchProductDetail(productId, selectedUserId)
      setProductDetail(detail)
      await postInteraction({
        userId: selectedUserId,
        productId,
        interactionType: 'view',
      })
      await loadUserContext(selectedUserId)
    } catch (err) {
      showToast(`Could not load product details: ${err.message}`)
    }
  }

  const currentUser = users.find((u) => u.id === selectedUserId)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        users={users}
        selectedUserId={selectedUserId}
        onSelectUser={handleSelectUser}
        onOpenCreateUser={() => setCreateUserOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1600px] space-y-10 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        {errorMsg && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 sm:flex-row sm:items-center sm:text-sm">
            <div>
              <strong className="font-semibold">Backend Connection Issue:</strong> {errorMsg}.
              <span className="mt-0.5 block text-xs text-rose-700">
                On free hosting, the server may be waking up from a cold start (30–50 seconds).
              </span>
            </div>
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetryConnection}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 self-start rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50 sm:self-auto"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
              {retrying ? 'Retrying...' : 'Retry Connection'}
            </button>
          </div>
        )}

        {activeView === 'shop' && (
          <>
            {showDemoGuide && (
              <section className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Quick Client Demo Guide
                    </h2>
                    <p className="text-xs text-slate-600">
                      Explore how SmartReco personalizes recommendations in 3 simple steps:
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDismissGuide}
                    aria-label="Dismiss demo guide"
                    className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-indigo-100 bg-white px-3 py-2.5 text-xs text-slate-700">
                    <span className="font-semibold text-indigo-700">1. Choose or Create User</span>
                    <p className="mt-0.5 text-slate-500">
                      Switch between 200+ shoppers or create a new cold-start user in the header.
                    </p>
                  </div>
                  <div className="rounded-xl border border-indigo-100 bg-white px-3 py-2.5 text-xs text-slate-700">
                    <span className="font-semibold text-indigo-700">2. Like, Dislike, or Rate</span>
                    <p className="mt-0.5 text-slate-500">
                      Interact with any product and watch Before vs After picks update live.
                    </p>
                  </div>
                  <div className="rounded-xl border border-indigo-100 bg-white px-3 py-2.5 text-xs text-slate-700">
                    <span className="font-semibold text-indigo-700">3. Check Demo Insights</span>
                    <p className="mt-0.5 text-slate-500">
                      Open Demo Insights to compare all 4 ML algorithms side by side.
                    </p>
                  </div>
                </div>
              </section>
            )}
            {/* Hero / Welcome Section */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:p-8">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl space-y-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    {strategy?.label || 'Personalized Shopping'}
                  </div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    {currentUser
                      ? `Welcome back, ${currentUser.display_name}`
                      : 'Welcome to SmartReco'}
                  </h1>
                  <p className="text-sm leading-relaxed text-slate-600">
                    Discover products tailored to your tastes. Select your interests or like and
                    rate items to watch recommendations adapt in real time.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        catalogRef.current?.scrollIntoView({ behavior: 'smooth' })
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                    >
                      Browse All Products
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 lg:max-w-md">
                  <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Your Interests</span>
                    {selectedInterests.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedInterests([])}
                        className="font-medium text-indigo-600 hover:text-indigo-700"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => {
                      const active = selectedInterests.includes(cat)
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleToggleInterest(cat)}
                          className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-medium transition ${active
                              ? 'bg-indigo-600 text-white'
                              : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                            }`}
                        >
                          {active ? `✓ ${cat}` : cat}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Instant Search Results (shown immediately when searching) */}
            {searchQuery.trim().length > 0 && (
              <div ref={catalogRef}>
                <ProductCatalog
                  selectedCategory={selectedCategory}
                  onSelectCategory={handleCategoryChange}
                  searchQuery={searchQuery}
                  onClearSearch={() => handleSearchChange('')}
                  products={products}
                  total={totalProducts}
                  offset={offset}
                  limit={PAGE_SIZE}
                  onPageChange={setOffset}
                  loading={catalogLoading}
                  userFeedbackMap={userFeedbackMap}
                  onInteract={handleInteract}
                  onInspect={handleInspect}
                  busyProductId={busyProductId}
                />
              </div>
            )}

            {/* 8 Visual Categories */}
            <CategoryGrid
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={(cat) => handleCategoryChange(cat, true)}
            />

            {/* Personalized Picked for You, Trending Products, Similar Products */}
            <RecommendationSections
              recommendations={recommendations}
              popularityOverride={popularityOverride}
              similarProducts={similarProducts}
              similarAnchorName={similarAnchorName}
              selectedInterests={selectedInterests}
              loading={recoLoading}
              hasHistory={hasHistory}
              userFeedbackMap={userFeedbackMap}
              changeSummary={changeSummary}
              newPickIds={newPickIds}
              onDismissChangeSummary={() => {
                setChangeSummary(null)
                setNewPickIds(new Set())
              }}
              onInteract={handleInteract}
              onInspect={handleInspect}
              busyProductId={busyProductId}
            />

            {/* Complete Product Catalogue (shown below when not actively searching) */}
            {searchQuery.trim().length === 0 && (
              <div ref={catalogRef}>
                <ProductCatalog
                  selectedCategory={selectedCategory}
                  onSelectCategory={handleCategoryChange}
                  searchQuery={searchQuery}
                  onClearSearch={() => handleSearchChange('')}
                  products={products}
                  total={totalProducts}
                  offset={offset}
                  limit={PAGE_SIZE}
                  onPageChange={setOffset}
                  loading={catalogLoading}
                  userFeedbackMap={userFeedbackMap}
                  onInteract={handleInteract}
                  onInspect={handleInspect}
                  busyProductId={busyProductId}
                />
              </div>
            )}
          </>
        )}

        {activeView === 'insights' && (
          <DemoInsights
            currentUser={currentUser}
            strategy={strategy}
            recommendations={recommendations}
            recentInteractions={recentInteractions}
            onInspect={handleInspect}
          />
        )}

        {activeView === 'about' && <HowItWorks />}
      </main>

      <ProductModal
        detail={productDetail}
        userFeedback={productDetail ? userFeedbackMap[productDetail.product.id] : null}
        onClose={() => setProductDetail(null)}
        onInteract={handleInteract}
        busyProductId={busyProductId}
      />

      <CreateUserModal
        isOpen={createUserOpen}
        categories={categories}
        onClose={() => setCreateUserOpen(false)}
        onCreate={handleCreateUser}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 shadow-lg sm:text-sm">
          {toast}
        </div>
      )}
    </div>
  )
}

export default App
