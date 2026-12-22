import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import PrimaryButton from "@/components/PrimaryButton";
import { colors, spacing } from "@/constants/theme";
import { ApiError, apiRequest, type RequestOptions } from "@/lib/api";
import { clearToken, readToken, saveToken } from "@/lib/session";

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
  logout: () => Promise<void>;
  request: <T>(path: `/${string}`, options?: Omit<RequestOptions, "token">) => Promise<T>;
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
  const [phase, setPhase] = useState<"checking" | "ready" | "offline" | "clearFailed">("checking");

  const logout = useCallback(async () => {
    attempt.current++;
    setSession(null);
    setPhase("checking");
    try {
      await clearToken();
      setPhase("ready");
    } catch {
      setPhase("clearFailed");
    }
  }, []);

  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    async function restore() {
      try {
        const token = await readToken();
        if (!active) return;
        if (token) {
          const { user } = await apiRequest<{ user: User }>("/auth/me", {
            token, signal: controller.signal,
          });
          if (!active) return;
          setSession({ user, token });
        }
        setPhase("ready");
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          await logout();
        } else {
          setPhase("offline");
        }
      } finally {
        clearTimeout(timeout);
      }
    }

    void restore();
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [logout, retry]);

  function retryRestore() {
    setPhase("checking");
    setRetry((value) => value + 1);
  }

  const login = useCallback(async ({ email, password }: Credentials) => {
    const current = ++attempt.current;
    const result = await apiRequest<Session>("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    // A later login or logout supersedes this request.
    if (current !== attempt.current) return;
    try {
      await saveToken(result.token);
    } catch {
      throw new ApiError(0, "Unable to save your session. Check your device storage and try again.");
    }
    if (current === attempt.current) setSession(result);
  }, []);

  const request = useCallback(async <T,>(
    path: `/${string}`, options?: Omit<RequestOptions, "token">,
  ) => {
    if (!session) throw new ApiError(401, "Please log in.");
    const current = attempt.current;
    try {
      return await apiRequest<T>(path, { ...options, token: session.token });
    } catch (error) {
      if (current === attempt.current && error instanceof ApiError && error.status === 401) {
        await logout();
      }
      throw error;
    }
  }, [logout, session]);

  if (phase !== "ready") {
    return (
      <View style={styles.screen}>
        {phase === "checking" ? (
          <ActivityIndicator accessibilityLabel="Checking session" color={colors.primary} />
        ) : phase === "clearFailed" ? (
          <>
            <Text style={styles.message}>Could not remove your saved login.</Text>
            <PrimaryButton title="Retry logout" onPress={logout} />
          </>
        ) : (
          <>
            <Text style={styles.message}>Could not verify your session. Check your connection and retry.</Text>
            <PrimaryButton title="Retry" onPress={retryRestore} />
            <PrimaryButton title="Log out" variant="secondary" onPress={logout} />
          </>
        )}
      </View>
    );
  }

  return (
    <AuthContext.Provider
      value={{ user: session?.user ?? null, token: session?.token ?? null, register, login, logout, request }}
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

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    padding: spacing.large,
    gap: spacing.medium,
  },
  message: { color: colors.text, textAlign: "center" },
});
