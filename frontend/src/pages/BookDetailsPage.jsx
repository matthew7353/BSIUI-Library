import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getBook } from '../api/library.js'
import ErrorBox from '../components/ErrorBox.jsx'
import SqlPreview from '../components/SqlPreview.jsx'
import { useSafeMode } from '../context/SafeModeContext.jsx'
import { useRequest } from '../hooks/useRequest.js'

export default function BookDetailsPage() {
  const { id } = useParams()
  const { safeMode } = useSafeMode()
  const request = useRequest()
  const book = request.data?.book

  const { run } = request
  useEffect(() => {
    run(() => getBook(safeMode, id))
  }, [run, safeMode, id])

  return (
    <>
      <Link to="/books">← Wróć do katalogu</Link>
      <ErrorBox error={request.error} />
      {book && (
        <article className="book-details">
          <h1>{book.title}</h1>
          <p className="muted">
            {book.author} · {book.year} · {book.category}
          </p>
          <p>{book.description}</p>
        </article>
      )}
      <SqlPreview sql={request.sql} />
    </>
  )
}
