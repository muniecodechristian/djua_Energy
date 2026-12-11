import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AuthUser } from '../../types/auth';

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  isCheckingAuth: boolean;
  setUser: (user: AuthUser | null) => void;
  logout: () => void;
  setInitialized: (status: boolean) => void;
  setCheckingAuth: (status: boolean) => void;
}

const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isInitialized: false,
      isCheckingAuth: false,

      setUser: (user) =>
        set({
          user,
          isAuthenticated: user !== null,
          isInitialized: true,
          isCheckingAuth: false,
        }),

      logout: () =>
        set({
          user: null,
          isAuthenticated: false,
          isInitialized: true,
          isCheckingAuth: false,
        }),

      setInitialized: (isInitialized) => set({ isInitialized }),
      setCheckingAuth: (isCheckingAuth) => set({ isCheckingAuth }),
    }),
    {
      name: 'djua-auth-storage',
      storage: createJSONStorage<AuthState>(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }) as AuthState,
    }
  )
);

export default useAuthStore;
