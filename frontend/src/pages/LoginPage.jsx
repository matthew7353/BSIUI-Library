import { useState } from 'react'
import { login } from '../api/library.js'
import ErrorBox from '../components/ErrorBox.jsx'
import SqlPreview from '../components/SqlPreview.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useSafeMode } from '../context/SafeModeContext.jsx'
import { useRequest } from '../hooks/useRequest.js'

export default function LoginPage() {
  const { safeMode } = useSafeMode()
  const { setUser } = useAuth()
  const request = useRequest()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    const result = await request.run(() => login(safeMode, username, password))
    if (result) setUser(result.user)
  }

  const loggedUser = request.data?.user

  return (
    <>
      <form className="card login-form" onSubmit={handleSubmit}>
        <h1>Logowanie</h1>
        <label>
          Login
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
        </label>
        <label>
          Hasło
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" disabled={request.loading}>
          Zaloguj
        </button>
        {loggedUser && (
          <p className="success">
            ✔ Zalogowano jako: {loggedUser.username} ({loggedUser.role})
          </p>
        )}
      </form>
      <ErrorBox error={request.error} />
      <SqlPreview sql={request.sql} />
    </>
  )
}
