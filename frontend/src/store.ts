import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type MenuItem = {
  id: string; name: string; slug: string; description: string; price: number; imageUrl: string;
  category?: { name: string; slug: string }; featured?: boolean; available?: boolean;
};
type CartItem = MenuItem & { quantity: number };
type AuthUser = { id: string; name: string; email: string; role: 'CUSTOMER' | 'STAFF' | 'ADMIN' } | null;

type Store = {
  cart: CartItem[];
  addToCart: (item: MenuItem, quantity?: number) => void;
  removeFromCart: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  user: AuthUser;
  accessToken: string;
  setAuth: (user: AuthUser, accessToken: string) => void;
  logout: () => void;
};

export const useStore = create<Store>()(persist((set, get) => ({
  cart: [],
  addToCart: (item, quantity = 1) => {
    const existing = get().cart.find(line => line.id === item.id);
    set({ cart: existing
      ? get().cart.map(line => line.id === item.id ? { ...line, quantity: line.quantity + quantity } : line)
      : [...get().cart, { ...item, quantity }] });
  },
  removeFromCart: id => set({ cart: get().cart.filter(line => line.id !== id) }),
  setQuantity: (id, quantity) => set({ cart: get().cart.map(line => line.id === id ? { ...line, quantity: Math.max(1, quantity) } : line) }),
  clearCart: () => set({ cart: [] }),
  user: null,
  accessToken: '',
  setAuth: (user, accessToken) => set({ user, accessToken }),
  logout: () => {
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';
    void fetch(`${apiUrl}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: get().accessToken ? { Authorization: `Bearer ${get().accessToken}` } : undefined,
    }).catch(() => undefined).finally(() => set({ user: null, accessToken: '' }));
  },
}), {
  name: 'savoria-store',
  partialize: state => ({ cart: state.cart, user: state.user }),
}));
