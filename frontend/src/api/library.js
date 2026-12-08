import { request } from './client.js'

export const login = (safe, username, password) =>
  request('/auth/login', { safe, method: 'POST', body: { username, password } })

export const getCategories = (safe) => request('/categories', { safe })

export const searchBooks = (safe, { q, categoryId }) => {
  const params = { q }
  if (categoryId) params.category_id = categoryId
  return request('/books', { safe, params })
}

// ID celowo nie jest rzutowane na liczbę – w trybie podatnym trafia do SQL bez zmian.
export const getBook = (safe, id) => request(`/books/${encodeURIComponent(id)}`, { safe })
