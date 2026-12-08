import { useNavigate } from 'react-router-dom'

export default function BookTable({ books }) {
  const navigate = useNavigate()

  if (books.length === 0) return <p className="muted">Brak wyników.</p>

  return (
    <table className="book-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Tytuł</th>
          <th>Autor</th>
          <th>Rok</th>
          <th>Kategoria</th>
        </tr>
      </thead>
      <tbody>
        {books.map((book, index) => (
          <tr key={`${book.id}-${index}`} onClick={() => navigate(`/books/${book.id}`)}>
            <td>{book.id}</td>
            <td>{book.title}</td>
            <td>{book.author}</td>
            <td>{book.year}</td>
            <td>{book.category}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
