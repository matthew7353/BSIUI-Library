import { createContext, useContext, useState } from 'react'

const AuthContext = createContext(null)

// Demo: zalogowany użytkownik trzymany tylko w stanie aplikacji (bez tokenów).
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const logout = () => setUser(null)

  return <AuthContext.Provider value={{ user, setUser, logout }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
