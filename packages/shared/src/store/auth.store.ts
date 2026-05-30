import { create } from 'zustand';

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: 'conductor' | 'pasajero';
  hasVehicle?: boolean;
  plan?: 'free' | 'basic' | 'pro';
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  
  login: (user: User, token: string) => void;
  logout: () => void;
  setUser: (user: User) => void;
  setIsLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: false,
  isAuthenticated: false,

  login: (user, token) => {
    set({
      user,
      token,
      isAuthenticated: true,
      isLoading: false,
    });
  },

  logout: () => {
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },

  setUser: (user) => {
    set({ user });
  },

  setIsLoading: (isLoading) => {
    set({ isLoading });
  },
}));
