"use client";

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { apiPath } from "@/lib/base-path";

export interface AppUser {
  id: string;
  email: string;
  nickname: string | null;
  age: number | null;
  gender: string | null;
  profile: Record<string, unknown> | null;
  isGuest?: boolean;
}

export interface AppSession {
  user: AppUser;
}

interface AuthContextType {
  user: AppUser | null;
  session: AppSession | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  isLoading: true,
  isAuthenticated: false,
  signOut: async () => {},
  refreshSession: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

interface AuthProviderProps {
  children: ReactNode;
  /** Server-resolved user so first paint is not blocked by /api/auth/session. */
  initialUser?: AppUser | null;
}

function makeAbortSignal(ms: number): AbortSignal | undefined {
  try {
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
      return AbortSignal.timeout(ms);
    }
  } catch {
    /* ignore */
  }
  if (typeof AbortController === "undefined") return undefined;
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

export function AuthProvider({ children, initialUser = null }: AuthProviderProps) {
  const [user, setUser] = useState<AppUser | null>(initialUser);
  const [session, setSession] = useState<AppSession | null>(
    initialUser ? { user: initialUser } : null,
  );
  const [isLoading, setIsLoading] = useState(!initialUser);

  const refreshSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(apiPath("/api/auth/session"), {
        credentials: "include",
        cache: "no-store",
        signal: makeAbortSignal(8000),
      });
      const data = (await res.json()) as { session: AppSession | null };
      setSession(data.session ?? null);
      setUser(data.session?.user ?? null);
    } catch {
      setSession(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        const res = await fetch(apiPath("/api/auth/session"), {
          credentials: "include",
          cache: "no-store",
          signal: makeAbortSignal(8000),
        });
        const data = (await res.json()) as { session: AppSession | null };
        if (!mounted) return;
        if (data.session?.user) {
          setSession(data.session);
          setUser(data.session.user);
        } else if (!initialUser) {
          setSession(null);
          setUser(null);
        }
      } catch {
        if (mounted && !initialUser) {
          setSession(null);
          setUser(null);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    void init();

    return () => {
      mounted = false;
    };
  }, [initialUser]);

  const signOut = useCallback(async () => {
    try {
      await fetch(apiPath("/api/auth/logout"), {
        method: "POST",
        credentials: "include",
      });
      setSession(null);
      setUser(null);
    } catch (error) {
      console.error("Sign out error:", error);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isAuthenticated: !!user,
        signOut,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
