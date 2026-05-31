// =============================================================================
// poolsar v0.2.2 — App Pasajero: Auth Store
// Fix: fullName ahora viene del perfil real del API
// =============================================================================
import { create }           from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage         from '@react-native-async-storage/async-storage';
import { authService, apiClient } from '../services/api.service';

interface User {
  id:       string;
  email:    string;
  fullName: string;
  role:     'conductor' | 'pasajero';
}

interface AuthState {
  user:            User | null;
  token:           string | null;
  isAuthenticated: boolean;
  isLoading:       boolean;
  hasProfile:      boolean;
  userRole:        string;

  restore:             () => Promise<void>;
  login:               (email: string, password: string) => Promise<void>;
  logout:              () => Promise<void>;
  setProfileCompleted: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user:            null,
      token:           null,
      isAuthenticated: false,
      isLoading:       false,
      hasProfile:      false,
      userRole:        '',

      restore: async () => {
        set({ isLoading: true });
        try {
          const token = await apiClient.getAccessToken();
          if (!token) {
            set({ isLoading: false, isAuthenticated: false });
            return;
          }
          set({ isLoading: false, token });
        } catch {
          set({ isAuthenticated: false, isLoading: false, token: null });
        }
      },

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        try {
          const res = await authService.login(email, password);
          await apiClient.saveTokens(
            res.accessToken,
            res.refreshToken,
            res.user.userRole,
            res.user.id,
          );

          // Obtener nombre real del perfil
          let fullName = email;
          try {
            const perfil = await apiClient.get<Record<string, string>>('/users/me');
            fullName = perfil['full_name'] ?? email;
          } catch { }

          set({
            isAuthenticated: true,
            isLoading:       false,
            userRole:        res.user.userRole,
            token:           res.accessToken,
            user: {
              id:       res.user.id,
              email:    res.user.email,
              fullName,
              role:     'pasajero',
            },
          });
        } catch (err) {
          set({ isLoading: false });
          throw err;
        }
      },

      logout: async () => {
        try { await authService.logout(); } catch { }
        await apiClient.clearTokens();
        set({
          user: null, token: null,
          isAuthenticated: false, isLoading: false,
          hasProfile: false, userRole: '',
        });
      },

      setProfileCompleted: () => set({ hasProfile: true }),
    }),
    {
      name:    'poolsar-pasajero-auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        user:            state.user,
        isAuthenticated: state.isAuthenticated,
        hasProfile:      state.hasProfile,
        userRole:        state.userRole,
      }),
    }
  )
);