// The logged-in user and the auth actions (login, register, logout, ...) from AuthProvider.
import { useContext } from 'react'
import { AuthContext } from '../context/contexts.js'

export function useAuth() {
  return useContext(AuthContext)
}
