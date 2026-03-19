import { createContext, useContext, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { candidateLogin } from '../lib/api'
import type { Candidate } from '../lib/api'

interface CandidateAuthContextValue {
  token: string | null
  candidate: Candidate | null
  isAuthenticated: boolean
  login: (email: string) => Promise<void>
  logout: () => void
  authFetch: (url: string, options?: RequestInit) => Promise<Response>
}

const CandidateAuthContext = createContext<CandidateAuthContextValue | null>(null)

const TOKEN_KEY = 'candidate_token'
const CANDIDATE_KEY = 'candidate_info'

export function CandidateAuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()

  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))
  const [candidate, setCandidate] = useState<Candidate | null>(() => {
    const stored = localStorage.getItem(CANDIDATE_KEY)
    return stored ? JSON.parse(stored) : null
  })

  const login = useCallback(async (email: string) => {
    const res = await candidateLogin(email)
    localStorage.setItem(TOKEN_KEY, res.token)
    localStorage.setItem(CANDIDATE_KEY, JSON.stringify(res.candidate))
    setToken(res.token)
    setCandidate(res.candidate)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(CANDIDATE_KEY)
    setToken(null)
    setCandidate(null)
    navigate('/espace-candidat')
  }, [navigate])

  const authFetch = useCallback(
    (url: string, options?: RequestInit) =>
      fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...options?.headers,
        },
      }),
    [token]
  )

  return (
    <CandidateAuthContext.Provider
      value={{ token, candidate, isAuthenticated: !!token, login, logout, authFetch }}
    >
      {children}
    </CandidateAuthContext.Provider>
  )
}

export function useCandidateAuth() {
  const ctx = useContext(CandidateAuthContext)
  if (!ctx) throw new Error('useCandidateAuth must be used inside CandidateAuthProvider')
  return ctx
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useCandidateAuth()
  const navigate = useNavigate()

  if (!isAuthenticated) {
    // Redirect on next tick to avoid render-phase navigation
    setTimeout(() => navigate('/espace-candidat'), 0)
    return null
  }

  return <>{children}</>
}
