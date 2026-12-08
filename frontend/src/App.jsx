import { Navigate, Route, Routes } from 'react-router-dom'
import AttackExamples from './components/AttackExamples.jsx'
import Navbar from './components/Navbar.jsx'
import BookDetailsPage from './pages/BookDetailsPage.jsx'
import BooksPage from './pages/BooksPage.jsx'
import LoginPage from './pages/LoginPage.jsx'

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Navigate to="/books" replace />} />
          <Route path="/books" element={<BooksPage />} />
          <Route path="/books/:id" element={<BookDetailsPage />} />
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </main>
      <AttackExamples />
    </>
  )
}
