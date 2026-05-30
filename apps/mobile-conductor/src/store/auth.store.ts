import { create }           from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage         from '@react-native-async-storage/async-storage';
import * as SecureStore     from 'expo-secure-store';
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
  hasPlan:         boolean;
  hasVehicle:      boolean;
  userRole:        string;

  restore:             () => Promise<void>;
  login:               (email: string, password: string) => Promise<void>;
  logout:              () => Promise<void>;
  setProfileCompleted: () => void;
  setPlanCompleted:    () => void;
  setVehicleCompleted: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user:            null,
      token:           null,
      isAuthenticated: false,
      isLoading:       false,
      hasProfile:      false,
      hasPlan:         false,
      hasVehicle:      false,
      userRole:        '',

      restore: async () => {
        set({ isLoading: true });
        try {
          // Limpiar todo storage al arrancar — fuerza login fresco
          await AsyncStorage.removeItem('poolsar-conductor-auth-storage');
          await SecureStore.deleteItemAsync('poolsar_access_token').catch(() => {});
          await SecureStore.deleteItemAsync('poolsar_refresh_token').catch(() => {});
          await SecureStore.deleteItemAsync('poolsar_user_role').catch(() => {});
          await SecureStore.deleteItemAsync('poolsar_user_id').catch(() => {});
          await SecureStore.deleteItemAsync('poolsar_public_user_id').catch(() => {});
          set({ isLoading: false, isAuthenticated: false, user: null, token: null });
        } catch {
          set({ isLoading: false, isAuthenticated: false });
        }
      },

      login: async (email: string, password: string) => {
        console.log('LOGIN ATTEMPT:', JSON.stringify({ email, password }));
        set({ isLoading: true });
        try {
          const res = await authService.login(email, password);
          await apiClient.saveTokens(
            res.accessToken,
            res.refreshToken,
            res.user.userRole,
            res.user.id,
          );
          set({
            isAuthenticated: true,
            isLoading:       false,
            userRole:        res.user.userRole,
            token:           res.accessToken,
            user: {
              id:       res.user.id,
              email:    res.user.email,
              fullName: res.user.email,
              role:     'conductor',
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
          hasProfile: false, hasPlan: false,
          hasVehicle: false, userRole: '',
        });
      },

      setProfileCompleted: () => set({ hasProfile: true }),
      setPlanCompleted:    () => set({ hasPlan:    true }),
      setVehicleCompleted: () => set({ hasVehicle: true }),
    }),
    {
      name:    'poolsar-conductor-auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        user:            state.user,
        isAuthenticated: state.isAuthenticated,
        hasProfile:      state.hasProfile,
        hasPlan:         state.hasPlan,
        hasVehicle:      state.hasVehicle,
        userRole:        state.userRole,
      }),
    }
  )
);
