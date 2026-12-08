import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCategories, searchBooks } from '../api/library.js'
import BookTable from '../components/BookTable.jsx'
import ErrorBox from '../components/ErrorBox.jsx'
import SqlPreview from '../components/SqlPreview.jsx'
import { useSafeMode } from '../context/SafeModeContext.jsx'
import { useRequest } from '../hooks/useRequest.js'

export default function BooksPage() {
  const { safeMode } = useSafeMode()
  const navigate = useNavigate()
  const books = useRequest()
  const [categories, setCategories] = useState([])
  const [q, setQ] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [filters, setFilters] = useState({ q: '', categoryId: '' })
  const [bookId, setBookId] = useState('')

  useEffect(() => {
    getCategories(true).then(setCategories).catch(() => setCategories([]))
  }, [])

  // Wyszukiwanie ponawia się także po przełączeniu trybu – łatwo porównać oba warianty.
  const { run } = books
  useEffect(() => {
    run(() => searchBooks(safeMode, filters))
  }, [run, safeMode, filters])

  const handleSearch = (event) => {
    event.preventDefault()
    setFilters({ q, categoryId })
  }

  const handleGoToBook = (event) => {
    event.preventDefault()
    if (bookId) navigate(`/books/${encodeURIComponent(bookId)}`)
  }

  return (
    <>
      <h1>Katalog książek</h1>

      <form className="search-form" onSubmit={handleSearch}>
        <label>
          Szukaj (tytuł lub autor)
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="np. tolkien" />
        </label>
        <label>
          Kategoria
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Wszystkie</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Szukaj</button>
      </form>

      <form className="search-form" onSubmit={handleGoToBook}>
        <label>
          Szczegóły książki po ID
          <input value={bookId} onChange={(e) => setBookId(e.target.value)} placeholder="np. 1" />
        </label>
        <button type="submit">Pokaż</button>
      </form>

      <ErrorBox error={books.error} />
      {books.data && <BookTable books={books.data.items} />}
      <SqlPreview sql={books.sql} />
    </>
  )
}
