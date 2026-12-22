import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

import { apiRequest } from "@/lib/api";

type User = {
  id: string;
  username: string;
  email: string;
  createdAt: string;
};

type Credentials = { email: string; password: string };
type Session = { user: User; token: string };

type AuthContextValue = {
  user: User | null;
  token: string | null;
  register: (account: Credentials & { username: string }) => Promise<User>;
  login: (credentials: Credentials) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function register(account: Credentials & { username: string }) {
  const { user } = await apiRequest<{ user: User }>("/auth/register", {
    method: "POST",
    body: account,
  });
  return user;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const attempt = useRef(0);

  const login = useCallback(async ({ email, password }: Credentials) => {
    const current = ++attempt.current;
    const result = await apiRequest<Session>("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    // A later login or logout supersedes this request.
    if (current === attempt.current) setSession(result);
  }, []);

  const logout = useCallback(() => {
    attempt.current++;
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user: session?.user ?? null, token: session?.token ?? null, register, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}
