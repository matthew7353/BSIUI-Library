export class ApiError extends Error {
  constructor(status, detail, sql) {
    super(detail)
    this.status = status
    this.sql = sql
  }
}

function formatDetail(detail) {
  // Błędy walidacji FastAPI (422) mają postać listy obiektów.
  if (Array.isArray(detail)) return detail.map((d) => d.msg).join(', ')
  return detail ?? 'Nieznany błąd'
}

export async function request(path, { safe, method = 'GET', params = {}, body } = {}) {
  const query = new URLSearchParams({ ...params, safe: String(safe) })
  const response = await fetch(`/api${path}?${query}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ApiError(response.status, formatDetail(data.detail), data.sql)
  }
  return data
}
