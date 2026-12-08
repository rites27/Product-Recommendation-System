const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  })
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const body = await res.json()
      if (body?.detail) detail = body.detail
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(detail)
  }
  return res.json()
}

export function fetchHealth() {
  return request('/api/health')
}

export function fetchUsers(limit = 500) {
  return request(`/api/users?limit=${limit}`)
}

export function createDemoUser({ displayName, preferredCategories }) {
  return request('/api/users', {
    method: 'POST',
    body: JSON.stringify({
      display_name: displayName,
      preferred_categories: preferredCategories,
    }),
  })
}

export function fetchCategories() {
  return request('/api/categories')
}

export function fetchProducts({ category = 'All', search = '', limit = 12, offset = 0 } = {}) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  })
  if (category && category !== 'All') params.set('category', category)
  if (search.trim()) params.set('search', search.trim())
  return request(`/api/products?${params.toString()}`)
}

export function fetchProductDetail(productId, userId) {
  return request(`/api/products/${productId}?user_id=${userId}`)
}

export function fetchRecommendations(userId, limit = 12) {
  return request(`/api/recommendations/${userId}?limit=${limit}`)
}

export function fetchPopularityRecommendations(userId, limit = 6, category = null) {
  const params = new URLSearchParams({ limit: String(limit) })
  if (category && category !== 'All') params.set('category', category)
  return request(`/api/recommendations/${userId}/popularity?${params.toString()}`)
}

export function fetchContentRecommendations(userId, limit = 4, productId = null) {
  const params = new URLSearchParams({ limit: String(limit) })
  if (productId) params.set('product_id', String(productId))
  return request(`/api/recommendations/${userId}/content?${params.toString()}`)
}

export function fetchUserInteractions(userId, limit = 50) {
  return request(`/api/users/${userId}/interactions?limit=${limit}`)
}

export function postInteraction({ userId, productId, interactionType, rating = null }) {
  return request('/api/interactions', {
    method: 'POST',
    body: JSON.stringify({
      user_id: userId,
      product_id: productId,
      interaction_type: interactionType,
      rating,
    }),
  })
}
