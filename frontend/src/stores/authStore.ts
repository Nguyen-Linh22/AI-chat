import { create } from 'zustand'
import type { User } from '../services/authService'

interface AuthState {
  user: User | null
  authChecked: boolean
  setUser: (user: User) => void
  clearUser: () => void
  setAuthChecked: (checked: boolean) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  authChecked: false,

  setUser: (user) => {
    set({ user, authChecked: true })
  },

  clearUser: () => {
    set({ user: null, authChecked: true })
  },

  setAuthChecked: (authChecked) => {
    set({ authChecked })
  }
}))