import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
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
import CreateUserModal from './components/CreateUserModal'
import DemoInsights from './components/DemoInsights'
import Header from './components/Header'
import InterestsFilter from './components/InterestsFilter'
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
  const [activeShelf, setActiveShelf] = useState('all')
  const [users, setUsers] = useState([])
  const [selectedUserId, setSelectedUserId] = useState(1)
  const [categories, setCategories] = useState([])
  const [selectedInterests, setSelectedInterests] = useState([])

  const [recommendations, setRecommendations] = useState(null)
  const [popularityOverride, setPopularityOverride] = useState(null)
  const [similarProducts, setSimilarProducts] = useState(null)
  const [similarAnchorName, setSimilarAnchorName] = useState(null)
  const [lastInspectedId, setLastInspectedId] = useState(null)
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
  const [toast, setToast] = useState(null)
  const [errorMsg, setErrorMsg] = useState(null)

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
      setRecentInteractions(histRes.interactions || [])
      if (usersRes?.users) setUsers(usersRes.users)
      setErrorMsg(null)
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load recommendations')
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
    setSelectedUserId(newUser.id)
    setSelectedInterests(newUser.preferred_categories || [])
    showToast(`Created #${newUser.id} ${newUser.display_name}`)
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
      setUsers(usersRes.users || [])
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

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat)
    setOffset(0)
  }

  const handleSearchChange = (q) => {
    setSearchQuery(q)
    setOffset(0)
  }

  const handleInteract = async (productId, interactionType, rating = null) => {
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
      await loadUserContext(selectedUserId)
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
  const isCatalogFiltered = selectedCategory !== 'All' || searchQuery.trim().length > 0

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        onResetHome={() => {
          setSelectedCategory('All')
          setSearchQuery('')
          setOffset(0)
          setActiveShelf('all')
          setActiveView('shop')
        }}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={handleCategoryChange}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        users={users}
        selectedUserId={selectedUserId}
        onSelectUser={handleSelectUser}
        onOpenCreateUser={() => setCreateUserOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1600px] space-y-8 px-4 py-6 sm:px-6 lg:px-10">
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
            {isCatalogFiltered ? (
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
            ) : (
              <>
                {/* Compact Welcome Strip */}
                <section className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs sm:flex-row sm:items-center">
                  <div>
                    <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                      {currentUser
                        ? `Welcome back, ${currentUser.display_name}`
                        : 'Welcome to SmartReco'}
                    </h1>
                    <p className="text-xs text-slate-500">
                      Select interests or like and rate items to personalize your store feed.
                    </p>
                  </div>

                  <InterestsFilter
                    categories={categories}
                    selectedInterests={selectedInterests}
                    onToggleInterest={handleToggleInterest}
                    onClear={() => setSelectedInterests([])}
                  />
                </section>

                {/* Selected Shelf or All 4 Shelves */}
                <RecommendationSections
                  activeShelf={activeShelf}
                  onSelectShelf={setActiveShelf}
                  recommendations={recommendations}
                  popularityOverride={popularityOverride}
                  similarProducts={similarProducts}
                  similarAnchorName={similarAnchorName}
                  selectedInterests={selectedInterests}
                  loading={recoLoading}
                  userFeedbackMap={userFeedbackMap}
                  onInteract={handleInteract}
                  onInspect={handleInspect}
                  busyProductId={busyProductId}
                />

                {/* Complete Product Catalogue */}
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
              </>
            )}
          </>
        )}

        {activeView === 'insights' && (
          <DemoInsights
            currentUser={currentUser}
            recentInteractions={recentInteractions}
            onInspect={handleInspect}
          />
        )}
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
