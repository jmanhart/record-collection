import { createContext } from "react";

export interface AdminAuthValue {
  isAdmin: boolean;
  isLoading: boolean;
  sendMagicLink: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const AdminAuthContext = createContext<AdminAuthValue | null>(null);
